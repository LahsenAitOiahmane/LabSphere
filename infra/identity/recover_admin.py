#!/usr/bin/env python3
"""Owner-invoked password recovery using Keycloak's temporary service account.

Run only in a private interactive SSH terminal. Never removes OTP or changes roles.
"""
import argparse
import getpass
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time
import urllib.error

from configure_identity import Identity, SetupError, STATE, apply, record_ready

COMPOSE = ['docker', 'compose', '-f', '/srv/labsphere/deploy/dependencies/compose.yaml',
           '-f', '/srv/labsphere/deploy/dependencies/azure-identity.override.json']
RECOVERY = STATE / 'recovery-private.json'
RECOVERY_IMAGE = Path('/opt/labsphere-identity/recovery-image.override.json')


def run(arguments, *, data=None, timeout=180, log=None):
    result = subprocess.run(arguments, input=data, capture_output=True, timeout=timeout)
    if log is not None:
        log.write_bytes(result.stdout + result.stderr)
        log.chmod(0o600)
    if result.returncode:
        raise SetupError('Recovery operation failed; private evidence retained; no secrets printed')
    return result.stdout.decode().strip()


def otp_count():
    query = "SELECT count(*) FROM user_entity u JOIN credential c ON c.user_id=u.id JOIN realm r ON r.id=u.realm_id WHERE r.name='master' AND u.username='lahsen-admin' AND c.type='otp'"
    return int(run(['docker', 'exec', 'labsphere-dev-postgres-1', 'psql', '-X', '-U', 'postgres',
                    '-d', 'keycloak', '-At', '-v', 'ON_ERROR_STOP=1', '-c', query]))


def authenticate_service(record):
    identity = Identity()
    identity.token = identity.request('/realms/master/protocol/openid-connect/token', 'POST',
        {'grant_type': 'client_credentials', 'client_id': record['clientId'],
         'client_secret': record['secret']}, form=True)['access_token']
    return identity


def cleanup(record):
    if not re.fullmatch(r'labsphere-recovery-[0-9]{19,}', record['clientId']):
        raise SetupError('Unexpected recovery client identity')
    query = "SELECT count(*) FROM client WHERE client_id='" + record['clientId'] + "'"
    count_args = ['docker', 'exec', 'labsphere-dev-postgres-1', 'psql', '-X', '-U', 'postgres',
                  '-d', 'keycloak', '-At', '-v', 'ON_ERROR_STOP=1', '-c', query]
    count = run(count_args)
    if count == '0':
        RECOVERY.unlink()
        print('NO_RECOVERY_CLIENT_EXISTS; stale private recovery state removed')
        return
    if count != '1':
        raise SetupError('Unexpected recovery client count')
    identity = authenticate_service(record)
    clients = identity.request('/admin/realms/master/clients?clientId=' + record['clientId'])
    if len(clients) != 1 or clients[0]['clientId'] != record['clientId']:
        raise SetupError('Unexpected recovery client inventory; inspect privately')
    client_id = clients[0]['id']
    identity.request('/admin/realms/master/clients/' + client_id, 'DELETE')
    # Check absence independently through safe PostgreSQL metadata, no passwords.
    count = run(count_args)
    if count != '0':
        raise SetupError('Recovery account deletion not verified')
    RECOVERY.unlink()
    print('TEMPORARY_RECOVERY_CLIENT_REMOVED')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cleanup', action='store_true')
    parser.add_argument('--operator-prepare', action='store_true',
                        help='Explicit owner-authorized root recovery/configuration; generated password stays private on VM')
    args = parser.parse_args()
    if os.name != 'posix' or os.geteuid() != 0 or (not args.cleanup and not args.operator_prepare and (not sys.stdin.isatty() or not sys.stdout.isatty())):
        raise SetupError('Run with sudo in your own interactive SSH terminal; no password arguments')
    os.umask(0o077)
    if STATE.is_symlink() or STATE.stat().st_uid != 0 or STATE.stat().st_mode & 0o077:
        raise SetupError('Unsafe private recovery directory')
    os.environ['DOCKER_CONFIG'] = '/srv/labsphere/delivery/docker-config'
    os.environ['BUILDX_CONFIG'] = '/srv/labsphere/delivery/docker-config/buildx'
    if RECOVERY.exists() or RECOVERY.is_symlink():
        if RECOVERY.is_symlink() or RECOVERY.stat().st_uid != 0 or RECOVERY.stat().st_mode & 0o077:
            raise SetupError('Unsafe recovery state')
        if not args.cleanup:
            raise SetupError('A recovery state already exists. Run this helper with --cleanup before another recovery')
        cleanup(json.loads(RECOVERY.read_text()))
        return
    if args.cleanup:
        print('NO_RECOVERY_CLIENT_PENDING')
        return
    if RECOVERY_IMAGE.is_symlink() or RECOVERY_IMAGE.stat().st_uid != 0 or RECOVERY_IMAGE.stat().st_mode & 0o077:
        raise SetupError('Require reviewed root-private optimized recovery image configuration')
    image_override = json.loads(RECOVERY_IMAGE.read_text())
    image = image_override.get('services', {}).get('keycloak', {}).get('image')
    if not isinstance(image, str) or not re.fullmatch(r'sha256:[0-9a-f]{64}', image) or image_override != {'services': {'keycloak': {'image': image}}}:
        raise SetupError('Recovery image must be an immutable reviewed local image only')
    password = secrets.token_urlsafe(32) if args.operator_prepare else getpass.getpass('New lahsen-admin password, at least16 characters (hidden): ')
    confirm = password if args.operator_prepare else getpass.getpass('Repeat new password (hidden): ')
    if password != confirm or len(password) < 16:
        raise SetupError('Passwords must match and contain at least16 characters; no changes made')
    del confirm
    before_otp = otp_count()
    if before_otp < 1:
        raise SetupError('Expected existing administrator OTP; no changes made')
    verified = sorted(Path('/srv/labsphere/backups/postgres').glob('*/verified.json'))
    if not verified or time.time() - verified[-1].stat().st_mtime > 86400 or json.loads(verified[-1].read_text()).get('status') != 'passed':
        raise SetupError('Require a recent verified backup before recovery')
    state = subprocess.run(['systemctl', 'is-active', 'labsphere-delivery.service'], capture_output=True).stdout.strip()
    if state not in (b'inactive', b'failed'):
        raise SetupError('Wait for active delivery before recovery; no changes made')
    was_active = subprocess.run(['systemctl', 'is-active', '--quiet', 'labsphere-delivery.timer']).returncode == 0
    run(['systemctl', 'stop', 'labsphere-delivery.timer'])
    stopped = False
    record = {'clientId': 'labsphere-recovery-' + str(time.time_ns()), 'secret': secrets.token_urlsafe(48)}
    created_state = False
    try:
        state = subprocess.run(['systemctl', 'is-active', 'labsphere-delivery.service'], capture_output=True).stdout.strip()
        if state not in (b'inactive', b'failed'):
            raise SetupError('Delivery started concurrently; retry when complete')
        with RECOVERY.open('x', encoding='utf-8') as target:
            json.dump(record, target)
        created_state = True
        stopped = True
        run(COMPOSE + ['stop', 'keycloak'])
        running = run(['docker', 'ps', '--filter', 'label=com.docker.compose.service=keycloak', '--format', '{{.ID}}'])
        if running:
            raise SetupError('All Keycloak server nodes must be stopped before bootstrap recovery')
        script = ('set -e; unset KC_BOOTSTRAP_ADMIN_USERNAME KC_BOOTSTRAP_ADMIN_PASSWORD; '
                  'IFS= read -r LABSPHERE_RECOVERY_SECRET; export LABSPHERE_RECOVERY_SECRET; '
                  'export KC_DB_PASSWORD="$(cat /run/secrets/keycloak_db_password)"; '
                  'exec /opt/keycloak/bin/kc.sh bootstrap-admin service --client-id "$1" '
                  '--client-secret:env LABSPHERE_RECOVERY_SECRET --no-prompt --optimized')
        run(COMPOSE + ['-f', str(RECOVERY_IMAGE), 'run', '--rm', '--no-deps', '-T', '--entrypoint', '/bin/bash', 'keycloak',
                       '-c', script, 'identity-recovery', record['clientId']],
            data=(record['secret'] + '\n').encode(), timeout=300,
            log=STATE / ('recovery-bootstrap-' + str(time.time_ns()) + '.log'))
        query = "SELECT count(*) FROM client WHERE client_id='" + record['clientId'] + "'"
        if run(['docker', 'exec', 'labsphere-dev-postgres-1', 'psql', '-X', '-U', 'postgres',
                '-d', 'keycloak', '-At', '-v', 'ON_ERROR_STOP=1', '-c', query]) != '1':
            raise SetupError('Bootstrap did not create the expected recovery client; password was not changed')
        run(COMPOSE + ['up', '-d', '--no-deps', '--wait', '--wait-timeout', '240', 'keycloak'], timeout=300)
        stopped = False
        identity = authenticate_service(record)
        users = identity.request('/admin/realms/master/users?exact=true&username=lahsen-admin')
        if len(users) != 1 or users[0]['username'] != 'lahsen-admin':
            raise SetupError('Expected exactly the existing lahsen-admin; no account replacement allowed')
        identity.request('/admin/realms/master/users/' + users[0]['id'] + '/reset-password',
                         'PUT', {'type': 'password', 'value': password, 'temporary': False})
        if args.operator_prepare:
            destination = STATE / 'lahsen-admin-password'
            if destination.is_symlink():
                raise SetupError('Unsafe private password destination')
            temporary = STATE / ('admin-password-' + str(time.time_ns()))
            with temporary.open('x', encoding='utf-8') as target:
                target.write(password + '\n')
            temporary.replace(destination)
        del password
        if otp_count() != before_otp:
            raise SetupError('Unexpected OTP inventory change; inspect privately')
        print('ADMIN_PASSWORD_RESET_OTP_RETAINED')
        if args.operator_prepare:
            snapshot = STATE / ('before-client-' + str(time.time_ns()) + '.json')
            if (STATE / 'ready.json').exists():
                (STATE / 'ready.json').rename(STATE / ('previous-ready-' + str(time.time_ns()) + '.json'))
            apply(identity, snapshot)
    finally:
        try:
            if stopped:
                run(COMPOSE + ['up', '-d', '--no-deps', '--wait', '--wait-timeout', '240', 'keycloak'], timeout=300)
            if created_state and RECOVERY.exists():
                cleanup(record)
        finally:
            if was_active:
                run(['systemctl', 'start', 'labsphere-delivery.timer'])
    if args.operator_prepare:
        record_ready(snapshot)
        print('AZURE_IDENTITY_CONFIGURED_AND_VERIFIED; password stored root-private on VM; OTP retained')
    else:
        print('NEXT: sudo python3 -B /opt/labsphere-identity/configure_identity.py (new password + existing OTP)')


if __name__ == '__main__':
    try:
        main()
    except (SetupError, OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError, urllib.error.URLError) as error:
        print(str(error) if isinstance(error, SetupError) else 'Recovery failed; inspect root-private state; no credentials printed', file=sys.stderr)
        sys.exit(1)
