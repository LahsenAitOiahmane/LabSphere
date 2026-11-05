"""Bounded operator provisioning session; never resets the human admin password."""
from contextlib import contextmanager
import base64
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import time

import recover_admin as r
from configure_identity import STATE, SetupError


class OperatorIdentity:
    """Refresh the short-lived operator token during a longer acceptance run."""
    def __init__(self,record):
        self.record=record
        self.identity=None
        self.refresh_at=0

    def request(self,*args,**kwargs):
        if self.identity is None or time.time()>=self.refresh_at:
            self.identity=r.authenticate_service(self.record)
            part=self.identity.token.split('.')[1]
            expiry=json.loads(base64.urlsafe_b64decode(part+'='*(-len(part)%4)))['exp']
            self.refresh_at=expiry-10
        return self.identity.request(*args,**kwargs)


@contextmanager
def session():
    if os.name != 'posix' or os.geteuid() != 0:
        raise SetupError('Run reviewed provisioning as root on the prepared VM')
    os.umask(0o077)
    if STATE.is_symlink() or STATE.stat().st_uid != 0 or STATE.stat().st_mode & 0o077:
        raise SetupError('Require root-private identity state')
    if r.RECOVERY.exists() or r.RECOVERY.is_symlink():
        raise SetupError('Finish existing operator recovery before provisioning')
    if r.RECOVERY_IMAGE.is_symlink() or r.RECOVERY_IMAGE.stat().st_uid != 0 or r.RECOVERY_IMAGE.stat().st_mode & 0o077:
        raise SetupError('Require reviewed private recovery image configuration')
    config = json.loads(r.RECOVERY_IMAGE.read_text())
    image = config.get('services', {}).get('keycloak', {}).get('image', '')
    if not re.fullmatch(r'sha256:[0-9a-f]{64}', image) or config != {'services': {'keycloak': {'image': image}}}:
        raise SetupError('Invalid immutable operator image')
    backups = sorted(Path('/srv/labsphere/backups/postgres').glob('*/verified.json'))
    if not backups or time.time()-backups[-1].stat().st_mtime > 86400 or json.loads(backups[-1].read_text()).get('status') != 'passed':
        raise SetupError('Require a fresh verified backup before provisioning')
    os.environ['DOCKER_CONFIG'] = '/srv/labsphere/delivery/docker-config'
    os.environ['BUILDX_CONFIG'] = '/srv/labsphere/delivery/docker-config/buildx'
    before = r.otp_count()
    if before < 1:
        raise SetupError('Expected existing master administrator OTP')
    state = subprocess.run(['systemctl','is-active','labsphere-delivery.service'],capture_output=True).stdout.strip()
    if state not in (b'inactive', b'failed'):
        raise SetupError('Wait for active delivery before provisioning')
    active = subprocess.run(['systemctl','is-active','--quiet','labsphere-delivery.timer']).returncode == 0
    r.run(['systemctl','stop','labsphere-delivery.timer'])
    record = {'clientId': 'labsphere-recovery-'+str(time.time_ns()), 'secret': secrets.token_urlsafe(48)}
    stopped = False
    created = False
    try:
        state = subprocess.run(['systemctl','is-active','labsphere-delivery.service'],capture_output=True).stdout.strip()
        if state not in (b'inactive', b'failed'):
            raise SetupError('Delivery started concurrently; retry after it finishes')
        with r.RECOVERY.open('x',encoding='utf-8') as target:
            json.dump(record,target)
        created = True
        stopped = True
        r.run(r.COMPOSE+['stop','keycloak'])
        if r.run(['docker','ps','--filter','label=com.docker.compose.service=keycloak','--format','{{.ID}}']):
            raise SetupError('All Keycloak nodes must be stopped for the operator bootstrap')
        script = ('set -e; unset KC_BOOTSTRAP_ADMIN_USERNAME KC_BOOTSTRAP_ADMIN_PASSWORD; '
                  'IFS= read -r LABSPHERE_RECOVERY_SECRET; export LABSPHERE_RECOVERY_SECRET; '
                  'export KC_DB_PASSWORD="$(cat /run/secrets/keycloak_db_password)"; '
                  'exec /opt/keycloak/bin/kc.sh bootstrap-admin service --client-id "$1" '
                  '--client-secret:env LABSPHERE_RECOVERY_SECRET --no-prompt --optimized')
        r.run(r.COMPOSE+['-f',str(r.RECOVERY_IMAGE),'run','--rm','--no-deps','-T','--entrypoint','/bin/bash',
                        'keycloak','-c',script,'identity-provision',record['clientId']],
              data=(record['secret']+'\n').encode(),timeout=300,
              log=STATE/('provision-bootstrap-'+str(time.time_ns())+'.log'))
        r.run(r.COMPOSE+['up','-d','--no-deps','--wait','--wait-timeout','240','keycloak'],timeout=300)
        stopped = False
        yield OperatorIdentity(record)
    finally:
        try:
            if stopped:
                r.run(r.COMPOSE+['up','-d','--no-deps','--wait','--wait-timeout','240','keycloak'],timeout=300)
            if created and r.RECOVERY.exists():
                r.cleanup(record)
            if r.otp_count() != before:
                raise SetupError('Unexpected master OTP inventory change')
        finally:
            if active:
                r.run(['systemctl','start','labsphere-delivery.timer'])
