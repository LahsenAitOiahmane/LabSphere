#!/usr/bin/env python3
"""Owner-authorized Azure login appearance only; no human credential changes."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

from configure_identity import STATE, SetupError
import recover_admin as r
from temporary_admin import session
from login_theme import SOURCE, FILES, FIELDS, settings, validate_bundle

OVERRIDE=Path('/srv/labsphere/deploy/dependencies/azure-identity.override.json')
TARGET=Path('/srv/labsphere/deploy/dependencies/keycloak/themes/labsphere')
MOUNT={'type':'bind','source':TARGET.as_posix(),'target':'/opt/keycloak/themes/labsphere','read_only':True}

def theme_override(before):
    result=json.loads(json.dumps(before))
    service=result['services']['keycloak']
    mounts=service.setdefault('volumes',[])
    if any(isinstance(v,str) and MOUNT['target'] in v for v in mounts):
        raise SetupError('Review existing short-form theme mount before installation')
    related=[v for v in mounts if isinstance(v,dict) and v.get('target')==MOUNT['target']]
    if related and related!=[MOUNT]:
        raise SetupError('Unexpected existing theme mount; review before replacement')
    if not related:
        mounts.append(MOUNT)
    return result

def save(path,value):
    path.write_text(json.dumps(value,indent=2),encoding='utf-8')
    path.chmod(0o600)

def install():
    if os.name!='posix' or os.geteuid()!=0:
        raise SetupError('Run with sudo on the prepared development VM')
    os.umask(0o077)
    validate_bundle()
    if STATE.is_symlink() or STATE.stat().st_uid!=0 or STATE.stat().st_mode&0o077:
        raise SetupError('Require existing root-private identity state')
    if OVERRIDE.is_symlink() or OVERRIDE.stat().st_uid!=0 or OVERRIDE.stat().st_mode&0o022:
        raise SetupError('Require reviewed root-owned identity override')
    # Refuse a foreign/symlink parent before any file or service changes.
    for path in (TARGET.parent.parent,TARGET.parent,TARGET):
        if path.is_symlink() or (path.exists() and (not path.is_dir() or path.stat().st_uid!=0 or path.stat().st_mode&0o022)):
            raise SetupError('Unexpected theme installation path')
    before=json.loads(OVERRIDE.read_text())
    updated=theme_override(before)
    active=subprocess.run(['systemctl','is-active','--quiet','labsphere-delivery.timer']).returncode==0
    snapshot=STATE/('login-theme-before-'+str(time.time_ns()))
    snapshot.mkdir(mode=0o700)
    save(snapshot/'override.json',before)
    changed=False
    activated=False
    previous=False
    r.run(['systemctl','stop','labsphere-delivery.timer'])
    try:
        state=subprocess.run(['systemctl','is-active','labsphere-delivery.service'],capture_output=True).stdout.strip()
        if state not in (b'inactive',b'failed'):
            raise SetupError('Wait for active application delivery before theme installation')
        for path in (TARGET.parent.parent,TARGET.parent):
            path.mkdir(mode=0o755,exist_ok=True)
        stage=TARGET.parent/('labsphere-next-'+str(time.time_ns()))
        shutil.copytree(SOURCE,stage)
        for path in [stage,*stage.rglob('*')]:
            path.chmod(0o755 if path.is_dir() else 0o644)
            os.chown(path,0,0)
        if TARGET.exists():
            TARGET.rename(snapshot/'theme')
            previous=True
        stage.rename(TARGET)
        changed=True
        save(OVERRIDE,updated)
        OVERRIDE.chmod(0o644)
        r.run(r.COMPOSE+['config','--quiet'])
        # This context validates the recent backup, stops/starts only Keycloak,
        # picks up the reviewed mount and removes its temporary service identity.
        with session() as identity:
            realm=identity.request('/admin/realms/cac')
            old={key:realm.get(key) for key in FIELDS}
            save(snapshot/'realm-settings.json',old)
            try:
                desired=settings(realm)
                identity.request('/admin/realms/cac','PUT',desired)
                actual=identity.request('/admin/realms/cac')
                if any(actual.get(key)!=value for key,value in desired.items()):
                    raise SetupError('Login theme realm settings not verified')
                from check_public import main as public_check
                saved=sys.argv
                try:
                    sys.argv=['check_public.py','--client-ready','--theme-ready']
                    public_check()
                finally:
                    sys.argv=saved
                activated=True
            except Exception:
                identity.request('/admin/realms/cac','PUT',old)
                raise
        save(snapshot/'result.json',{'status':'passed','theme':'labsphere','realm':'cac',
                                    'temporary_admin_removed':True,'human_credentials_changed':False})
        print('LABSPHERE_LOGIN_THEME_INSTALLED; snapshot='+str(snapshot))
    except Exception:
        if changed and not activated:
            # Preserve failed assets for private diagnosis instead of recursive deletion.
            TARGET.rename(snapshot/'failed-theme')
            if previous:
                (snapshot/'theme').rename(TARGET)
            save(OVERRIDE,before)
            OVERRIDE.chmod(0o644)
            r.run(r.COMPOSE+['up','-d','--no-deps','--wait','--wait-timeout','240','keycloak'],timeout=300)
        # If temporary-operator cleanup itself fails after activation, retain the
        # matching assets/realm settings. Never leave the realm pointing at missing files.
        raise
    finally:
        if active:
            r.run(['systemctl','start','labsphere-delivery.timer'])

if __name__=='__main__':
    try:
        install()
    except (SetupError,OSError,ValueError,KeyError,subprocess.SubprocessError) as error:
        print(str(error) if isinstance(error,SetupError) else 'LOGIN_THEME_INSTALL_FAILED; inspect private snapshot; no secrets printed',file=sys.stderr)
        sys.exit(1)
