#!/usr/bin/env python3
"""Root-only local PostgreSQL backup and isolated restore drill for this dev VM.

No network ports, live restores, cloud writes, or credential output. Backup files
contain sensitive database contents and role password hashes; never commit them.
"""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone

ROOT = Path('/srv/labsphere/backups/postgres')
COMPOSE = ['docker', 'compose', '-f', '/srv/labsphere/deploy/dependencies/compose.yaml']
DATABASES = ('cac', 'keycloak', 'postgres')
ARCHIVES = ('globals.sql', 'cac.dump', 'keycloak.dump', 'postgres.dump')
SCHEMAS = "SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname <> 'information_schema' ORDER BY 1"
TABLES = "SELECT n.nspname,c.relname,pg_get_userbyid(c.relowner) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p','S') AND n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' ORDER BY 1,2"


def run(args, *, log, output=None, input_file=None, timeout=600):
    with open(log, 'ab') as err:
        result = subprocess.run(args, stdin=input_file or subprocess.DEVNULL,
                                stdout=output if output is not None else subprocess.PIPE,
                                stderr=err, timeout=timeout, check=True)
    return result.stdout.decode().strip() if output is None else None


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def live_query(db, sql, log):
    return run(COMPOSE + ['exec', '-T', 'postgres', 'psql', '-X', '-U', 'postgres',
                         '-d', db, '-At', '-v', 'ON_ERROR_STOP=1', '-c', sql], log=log)


def write_json(path, value):
    with path.open('x') as target:
        json.dump(value, target, indent=2, sort_keys=True)
        target.write('\n')
        target.flush()
        os.fsync(target.fileno())


def backup():
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    name = stamp + '-' + uuid.uuid4().hex[:8]
    staging = ROOT / ('.partial-' + name)
    staging.mkdir(mode=0o700)
    log = staging / 'backup.log'
    cid = run(COMPOSE + ['ps', '-q', 'postgres'], log=log)
    if not re.fullmatch(r'[0-9a-f]{12,64}', cid):
        raise RuntimeError('Expected exactly one PostgreSQL container')
    image = run(['docker', 'inspect', '-f', '{{.Image}}', cid], log=log)
    manifest = {'format': 1, 'created_at_utc': stamp, 'image_id': image,
                'databases': list(DATABASES), 'inventory': {}}
    # Globals deliberately include SCRAM hashes for complete role recovery.
    with (staging / 'globals.sql').open('xb') as target:
        run(COMPOSE + ['exec', '-T', 'postgres', 'pg_dumpall', '-U', 'postgres',
                       '--globals-only'], log=log, output=target)
    for db in DATABASES:
        with (staging / (db + '.dump')).open('xb') as target:
            run(COMPOSE + ['exec', '-T', 'postgres', 'pg_dump', '-U', 'postgres',
                           '--format=custom', '--create', '--lock-wait-timeout=30s',
                           '--dbname=' + db], log=log, output=target)
        # Inventory is a post-dump schema/ownership check, not a cross-DB snapshot.
        manifest['inventory'][db] = {'schemas': live_query(db, SCHEMAS, log),
                                     'tables': live_query(db, TABLES, log)}
    manifest['keycloak_admin_otp'] = live_query('keycloak',
        "SELECT count(*) FROM user_entity u JOIN credential c ON c.user_id=u.id WHERE u.username='lahsen-admin' AND c.type='otp'", log)
    write_json(staging / 'manifest.json', manifest)
    names = ARCHIVES + ('manifest.json',)
    write_json(staging / 'checksums.json', {n: digest(staging / n) for n in names})
    # Flush artifact data before publishing a completed set on this filesystem.
    for n in names + ('checksums.json',):
        with (staging / n).open('rb') as artifact:
            os.fsync(artifact.fileno())
    os.sync()
    final = ROOT / name
    staging.rename(final)
    print('BACKUP_CREATED=' + str(final), flush=True)
    return final


def validate_set(path):
    if path.is_symlink() or path.parent.resolve() != ROOT.resolve():
        raise RuntimeError('Backup must be a direct, non-symlink child of the backup root')
    if not re.fullmatch(r'\d{8}T\d{6}Z-[0-9a-f]{8}', path.name):
        raise RuntimeError('Unexpected backup name')
    if path.stat().st_uid != 0 or path.stat().st_mode & 0o077:
        raise RuntimeError('Backup directory must be root-owned mode 0700')
    checksums = json.loads((path / 'checksums.json').read_text())
    if set(checksums) != set(ARCHIVES + ('manifest.json',)):
        raise RuntimeError('Unexpected checksum inventory')
    for name, expected in checksums.items():
        artifact = path / name
        if artifact.is_symlink() or not artifact.is_file() or digest(artifact) != expected:
            raise RuntimeError('Backup integrity check failed')
    manifest = json.loads((path / 'manifest.json').read_text())
    if manifest['format'] != 1 or manifest['databases'] != list(DATABASES):
        raise RuntimeError('Unsupported backup manifest')
    if not re.fullmatch(r'sha256:[0-9a-f]{64}', manifest['image_id']):
        raise RuntimeError('Invalid pinned local image ID')
    return manifest


def verify(path):
    manifest = validate_set(path)
    name = 'labsphere-restore-' + uuid.uuid4().hex
    admin = 'restore_' + uuid.uuid4().hex[:16]
    log = path / 'restore.log'
    started = time.monotonic()
    created = False

    def query(db, sql):
        return run(['docker', 'exec', name, 'psql', '-X', '-U', admin, '-d', db,
                    '-At', '-v', 'ON_ERROR_STOP=1', '-c', sql], log=log)

    try:
        run(['docker', 'run', '-d', '--name', name, '--network=none', '--read-only',
             '--label', 'labsphere.backup-restore-test=true', '--memory=2g',
             '--memory-swap=2g', '--cpus=1', '--pids-limit=256',
             '--security-opt=no-new-privileges:true',
             '--tmpfs', '/var/lib/postgresql/data:rw,size=1g',
             '--tmpfs', '/var/run/postgresql:rw,size=16m',
             '--tmpfs', '/tmp:rw,size=32m', '-e', 'POSTGRES_USER=' + admin,
             '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', manifest['image_id']], log=log)
        created = True
        # Trust is confined to this disposable, network-none container; no ports,
        # application networks, persistent volume, or live secrets are attached.
        for attempt in range(60):
            try:
                if query('postgres', 'SELECT 1') == '1':
                    break
            except subprocess.CalledProcessError:
                pass
            time.sleep(1)
        else:
            raise RuntimeError('Isolated restore server readiness timed out')
        with (path / 'globals.sql').open('rb') as source:
            run(['docker', 'exec', '-i', name, 'psql', '-X', '-U', admin, '-d', 'postgres',
                 '-v', 'ON_ERROR_STOP=1'], log=log, input_file=source)
        for db in DATABASES:
            with (path / (db + '.dump')).open('rb') as source:
                command = ['docker', 'exec', '-i', name, 'pg_restore', '-U', admin,
                           '--exit-on-error', '--dbname=postgres']
                if db != 'postgres':
                    command += ['--create']
                run(command, log=log, input_file=source)
            actual = {'schemas': query(db, SCHEMAS), 'tables': query(db, TABLES)}
            if actual != manifest['inventory'][db]:
                raise RuntimeError('Restored schema/ownership inventory mismatch: ' + db)
            # Read every restored table; retain only counts, not row contents.
            scans = query(db, "SELECT format('SELECT count(*) FROM %I.%I;',n.nspname,c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'")
            for sql in scans.splitlines():
                query(db, sql)
            print('RESTORE_DATABASE_PASSED=' + db, flush=True)
        otp = query('keycloak', "SELECT count(*) FROM user_entity u JOIN credential c ON c.user_id=u.id WHERE u.username='lahsen-admin' AND c.type='otp'")
        if otp != manifest['keycloak_admin_otp'] or int(otp) < 1:
            raise RuntimeError('Permanent Keycloak administrator OTP recovery check failed')
        # Live-stack service boundaries must also survive backup/restore.
        for service in ('equipment', 'maintenance', 'calibration', 'stock', 'document', 'notification'):
            if query('cac', f"SELECT has_schema_privilege('svc_{service}','{service}','USAGE') AND NOT has_database_privilege('svc_{service}','keycloak','CONNECT')") != 't':
                raise RuntimeError('Restored service isolation check failed')
        result = {'status': 'passed', 'checked_at_utc': datetime.now(timezone.utc).isoformat(),
                  'duration_seconds': round(time.monotonic() - started, 2),
                  'databases': list(DATABASES), 'keycloak_admin_otp_recovered': True}
        # Repeated drills replace only this generated result, never backup data.
        temp = path / ('.verified-' + uuid.uuid4().hex + '.json')
        write_json(temp, result)
        temp.replace(path / 'verified.json')
        print('RESTORE_DRILL_PASSED seconds=' + str(result['duration_seconds']), flush=True)
    finally:
        if created:
            label = run(['docker', 'inspect', '-f', '{{index .Config.Labels "labsphere.backup-restore-test"}}', name], log=log)
            if label != 'true':
                raise RuntimeError('Refusing to remove a container without the restore-test label')
            run(['docker', 'rm', '-f', name], log=log)
            print('TEMPORARY_RESTORE_CONTAINER_REMOVED', flush=True)


def prune():
    # Seven newest verified sets only. Never recursively delete directories or
    # prune partial/unknown sets. This retention is explicit and root-confined.
    sets = sorted(p for p in ROOT.iterdir() if not p.is_symlink()
                  and re.fullmatch(r'\d{8}T\d{6}Z-[0-9a-f]{8}', p.name)
                  and (p / 'verified.json').is_file())
    allowed = set(ARCHIVES + ('manifest.json', 'checksums.json', 'backup.log', 'restore.log', 'verified.json'))
    for path in sets[:-7]:
        validate_set(path)
        if json.loads((path / 'verified.json').read_text()).get('status') != 'passed':
            continue
        children = list(path.iterdir())
        if any(p.name not in allowed or p.is_symlink() or not p.is_file() for p in children):
            continue
        for child in children:
            child.unlink()
        path.rmdir()
        print('EXPIRED_LOCAL_BACKUP_REMOVED=' + path.name, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['backup', 'verify'])
    parser.add_argument('--set', type=Path)
    args = parser.parse_args()
    if os.geteuid() != 0:
        parser.error('Run with sudo')
    os.umask(0o077)
    for mount in ('/srv/labsphere', '/var/lib/docker', '/var/lib/containerd'):
        subprocess.run(['mountpoint', '-q', mount], check=True)
    ROOT.mkdir(mode=0o700, exist_ok=True)
    if ROOT.is_symlink() or ROOT.resolve() != ROOT or ROOT.stat().st_uid != 0 or ROOT.stat().st_mode & 0o077:
        raise RuntimeError('Backup root must be a root-owned real directory mode 0700')
    with open('/run/lock/labsphere-postgres-backup.lock', 'a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if args.mode == 'backup':
            if args.set:
                parser.error('--set is only valid for verify')
            path = backup()
            verify(path)
            prune()
        else:
            if not args.set:
                parser.error('verify requires --set with an exact backup path')
            verify(args.set)


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        # Detailed command errors can include sensitive SQL: root-only logs, not stdout.
        print('BACKUP_FAILED type=' + type(error).__name__ + '; inspect root-only backup/restore logs', file=sys.stderr)
        sys.exit(1)
