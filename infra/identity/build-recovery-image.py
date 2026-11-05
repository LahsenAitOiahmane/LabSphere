#!/usr/bin/env python3
"""Build/test the fixed recovery tool image without any live database access."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
TARGET = Path('/opt/labsphere-identity/recovery-image.override.json')


def main():
    if os.name != 'posix' or os.geteuid() != 0:
        raise RuntimeError('Run with sudo on the prepared VM')
    os.umask(0o077)
    if TARGET.is_symlink() or TARGET.parent.is_symlink() or TARGET.parent.stat().st_uid != 0 or TARGET.parent.stat().st_mode & 0o077:
        raise RuntimeError('Require private root-owned recovery-tool directory')
    os.environ['DOCKER_CONFIG'] = '/srv/labsphere/delivery/docker-config'
    os.environ['BUILDX_CONFIG'] = '/srv/labsphere/delivery/docker-config/buildx'
    result = subprocess.run(['docker', 'build', '--tag', 'labsphere/keycloak-recovery:26.8.0',
                             '--file', str(HERE / 'keycloak-recovery.Dockerfile'), str(HERE)],
                            capture_output=True, timeout=300)
    if result.returncode:
        raise RuntimeError('Fixed recovery image build failed')
    image = subprocess.check_output(['docker', 'image', 'inspect', 'labsphere/keycloak-recovery:26.8.0',
                                     '--format', '{{.Id}}'], text=True, timeout=20).strip()
    if not re.fullmatch(r'sha256:[0-9a-f]{64}', image):
        raise RuntimeError('Unexpected recovery image identity')
    # All credentials below are invalid test fixtures; network-none cannot reach live DB.
    args = ['docker', 'run', '--rm', '--network', 'none', '--cap-drop', 'ALL',
            '--security-opt', 'no-new-privileges:true', '--memory', '1536m', '--cpus', '1.5',
            '--env', 'KC_DB_URL=jdbc:postgresql://127.0.0.1:1/recovery_probe',
            '--env', 'KC_DB_USERNAME=probe', '--env', 'KC_DB_PASSWORD=invalid-fixture',
            '--env', 'RECOVERY_PROBE_SECRET=noncredential-probe-value',
            '--entrypoint', '/opt/keycloak/bin/kc.sh', image, 'bootstrap-admin', 'service',
            '--client-id', 'no-account', '--client-secret:env', 'RECOVERY_PROBE_SECRET',
            '--no-prompt', '--optimized', '--db-connect-timeout=3s']
    result = subprocess.run(args, capture_output=True, timeout=70)
    output = (result.stdout + result.stderr).decode(errors='replace').lower()
    if result.returncode == 0 or not any(term in output for term in
            ('connection refused', 'unable to obtain', 'failed to obtain', 'failed to connect', 'connection attempt failed')):
        raise RuntimeError('Expected real unreachable-database failure from optimized CLI')
    temporary = TARGET.with_suffix('.next.json')
    if temporary.exists() or temporary.is_symlink():
        raise RuntimeError('Unexpected pending recovery image configuration')
    with temporary.open('x', encoding='utf-8') as target:
        json.dump({'services': {'keycloak': {'image': image}}}, target)
    temporary.replace(TARGET)
    print('OPTIMIZED_RECOVERY_IMAGE_AND_FAILURE_BEHAVIOR_VERIFIED=' + image)


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, ValueError, subprocess.SubprocessError):
        print('RECOVERY_IMAGE_PREPARATION_FAILED; no live database accessed', file=sys.stderr)
        sys.exit(1)
