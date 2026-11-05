#!/usr/bin/env python3
"""Reviewed VM operator preparation, not a feature deployment or MFA bypass."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
DEPENDENCIES = Path('/srv/labsphere/deploy/dependencies')
STATE = Path('/srv/labsphere/config/identity')
SITE = Path('/etc/nginx/sites-enabled/labsphere-http.conf')
RUNTIME = Path('/etc/labsphere-delivery/runtime.json')
COMPOSE = ['docker', 'compose', '-f', str(DEPENDENCIES / 'compose.yaml')]


def run(args, timeout=180):
    result = subprocess.run(args, capture_output=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError('Operator command failed; no potentially sensitive output printed')
    return result.stdout.decode().strip()


def safe_directory(path, mode):
    if path.is_symlink() or (path.exists() and (not path.is_dir() or path.stat().st_uid != 0)):
        raise RuntimeError('Unexpected operator directory')
    path.mkdir(mode=mode, exist_ok=True)
    path.chmod(mode)


def install():
    if os.name != 'posix' or os.geteuid() != 0:
        raise RuntimeError('Run with sudo on the prepared VM')
    os.umask(0o077)
    for mount in ('/srv/labsphere', '/var/lib/docker'):
        run(['mountpoint', '-q', mount])
    os.environ['DOCKER_CONFIG'] = '/srv/labsphere/delivery/docker-config'
    os.environ['BUILDX_CONFIG'] = '/srv/labsphere/delivery/docker-config/buildx'
    verified = sorted(Path('/srv/labsphere/backups/postgres').glob('*/verified.json'))
    if not verified or verified[-1].is_symlink() or time.time() - verified[-1].stat().st_mtime > 86400 or json.loads(verified[-1].read_text()).get('status') != 'passed':
        raise RuntimeError('Require a verified recent backup/restore before changing identity')
    state = subprocess.run(['systemctl', 'is-active', 'labsphere-delivery.service'], capture_output=True).stdout.strip()
    if state not in (b'inactive', b'failed'):
        raise RuntimeError('Wait for current delivery to finish')
    gateway = run(['docker', 'network', 'inspect', 'labsphere-dev-admin', '--format', '{{range .IPAM.Config}}{{.Gateway}}{{end}}'])
    if gateway != '172.19.0.1':
        raise RuntimeError('Admin network gateway changed; review trusted proxy configuration')
    safe_directory(STATE, 0o700)
    snapshot = STATE / ('operator-before-' + str(time.time_ns()))
    snapshot.mkdir(mode=0o700)
    safe_directory(Path('/etc/labsphere-edge'), 0o755)
    safe_directory(Path('/opt/labsphere-identity'), 0o700)
    targets = [
        (HERE / 'frontend-auth.json', Path('/etc/labsphere-edge/frontend-auth.json'), 0o644),
        (HERE / 'configure_identity.py', Path('/opt/labsphere-identity/configure_identity.py'), 0o700),
        (HERE / 'recover_admin.py', Path('/opt/labsphere-identity/recover_admin.py'), 0o700),
        (HERE / 'build-recovery-image.py', Path('/opt/labsphere-identity/build-recovery-image.py'), 0o700),
        (HERE / 'keycloak-recovery.Dockerfile', Path('/opt/labsphere-identity/keycloak-recovery.Dockerfile'), 0o600),
        (HERE / '.dockerignore', Path('/opt/labsphere-identity/.dockerignore'), 0o600),
        (HERE / 'azure-keycloak.override.json', DEPENDENCIES / 'azure-identity.override.json', 0o644),
        (HERE.parent / 'compose/keycloak/entrypoint.sh', DEPENDENCIES / 'keycloak/entrypoint.sh', 0o755),
        (HERE.parent / 'delivery/delivery.py', Path('/opt/labsphere-delivery/delivery.py'), 0o700),
        (HERE / 'delivery-runtime.json', RUNTIME, 0o600),
        (HERE.parent / 'edge/labsphere-https.conf', SITE, 0o644),
    ]
    previous = []
    # Install the reviewed read-only theme before recreating dependencies.
    from login_theme import SOURCE as theme_source, FILES as theme_files, validate_bundle
    validate_bundle()
    theme_root=DEPENDENCIES/'keycloak/themes/labsphere'
    for relative in theme_files:
        target=theme_root/relative
        for directory in (theme_root.parent.parent,theme_root.parent,theme_root):
            safe_directory(directory,0o755)
        directory=theme_root
        for part in Path(relative).parts[:-1]:
            directory=directory/part
            safe_directory(directory,0o755)
        targets.append((theme_source/relative,target,0o644))
    for index, (source, target, mode) in enumerate(targets):
        if not source.is_file() or source.is_symlink() or target.is_symlink() or (target.exists() and not target.is_file()):
            raise RuntimeError('Unexpected install target/source')
        backup = snapshot / str(index)
        existed = target.exists()
        if existed:
            shutil.copy2(target, backup)
        previous.append((target, backup, existed))
    (snapshot / 'inventory.json').write_text(json.dumps([{'target': str(t), 'backup': str(b), 'existed': e}
                                                       for t, b, e in previous]), encoding='utf-8')
    was_active = subprocess.run(['systemctl', 'is-active', '--quiet', 'labsphere-delivery.timer']).returncode == 0
    run(['systemctl', 'stop', 'labsphere-delivery.timer'])
    keycloak_changed = False
    files_changed = False
    try:
        # Check again after stopping the timer, so a concurrent poll cannot race install.
        state = subprocess.run(['systemctl', 'is-active', 'labsphere-delivery.service'], capture_output=True).stdout.strip()
        if state not in (b'inactive', b'failed'):
            raise RuntimeError('Delivery became active; retry when finished')
        files_changed = True
        for source, target, mode in targets:
            shutil.copyfile(source, target)
            target.chmod(mode)
            os.chown(target, 0, 0)
        run(['python3', '-B', '-c', "import sys;sys.path.insert(0,'/opt/labsphere-delivery');import delivery;assert delivery.runtime_profile()"])
        rendered = run(['python3', '-B', '-c', "import sys,json;sys.path.insert(0,'/opt/labsphere-delivery');import delivery;print(json.dumps(delivery.operator_manifest(json.load(open('/srv/labsphere/delivery/current.json'))['images'])))"])
        manifest = snapshot / 'prepared-manifest.json'
        manifest.write_text(rendered, encoding='utf-8')
        run(['docker', 'compose', '-f', str(manifest), 'config', '--quiet'])
        run(COMPOSE + ['-f', str(DEPENDENCIES / 'azure-identity.override.json'), 'config', '--quiet'])
        run(['nginx', '-t'])
        keycloak_changed = True
        run(COMPOSE + ['-f', str(DEPENDENCIES / 'azure-identity.override.json'), 'up', '-d', '--no-deps',
                       '--wait', '--wait-timeout', '240', 'keycloak'], timeout=300)
        run(['systemctl', 'reload', 'nginx'])
    except Exception:
        if files_changed:
            for target, backup, existed in reversed(previous):
                if existed:
                    shutil.copy2(backup, target)
                else:
                    target.unlink(missing_ok=True)
        if keycloak_changed:
            override = DEPENDENCIES / 'azure-identity.override.json'
            prior = ['-f', str(override)] if override.exists() else []
            run(COMPOSE + prior + ['up', '-d', '--no-deps', '--wait', '--wait-timeout', '240', 'keycloak'], timeout=300)
        if files_changed:
            run(['nginx', '-t'])
            run(['systemctl', 'reload', 'nginx'])
        raise
    finally:
        if was_active:
            run(['systemctl', 'start', 'labsphere-delivery.timer'])
    print('AZURE_OPERATOR_FILES_AND_IDENTITY_PROXY_READY backup=' + str(snapshot))
    print('NEXT: owner runs sudo python3 -B /opt/labsphere-identity/configure_identity.py in private SSH terminal')


if __name__ == '__main__':
    try:
        install()
    except (RuntimeError, OSError, ValueError, subprocess.SubprocessError):
        print('AZURE_PREPARATION_FAILED; operator files restored if installation started; inspect privately', file=sys.stderr)
        sys.exit(1)
