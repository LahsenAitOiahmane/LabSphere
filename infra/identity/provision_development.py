#!/usr/bin/env python3
"""Explicitly authorized provisional SCRUM-124 accounts; no secret output."""
import argparse
import json
import os
import re
from pathlib import Path
import secrets
import sys
import time
import urllib.error
import urllib.parse

from configure_identity import SetupError, STATE
from temporary_admin import session

STORY = 'SCRUM-124'
ROOT = STATE / 'development-accounts-SCRUM-124'
PREFIX = '/admin/realms/cac'
MARKER = 'labsphere_dev_assignment'
ASSIGNMENTS = {
    'lahsen': ('DIRECTEUR', []),
    'sultan': ('RESPONSABLE_POLE', ['DEVTESTA']),
    'mohamed': ('TECHNICIEN', ['DEVTESTA']),
    'anas': ('QUALITE', []),
    'qa-utilisateur': ('UTILISATEUR', ['DEVTESTA']),
}


def require_private_access_logging(config):
    match=re.search(r'log_format labsphere_public ([^;]+);',config)
    allowed={'remote_addr','time_local','request_method','uri','server_protocol','status','body_bytes_sent'}
    variables=set(re.findall(r'\$([A-Za-z_][A-Za-z0-9_]*)',match[1])) if match else set()
    if not match or variables!=allowed or '${' in match[1]:
        raise SetupError('Install query-free access logging before public OIDC acceptance')
    if config.count('access_log /var/log/nginx/labsphere-access.log labsphere_public;')!=2:
        raise SetupError('Both public listeners must use the reviewed private access-log format')


def save(path, value):
    temporary = path.with_name(path.name+'.next-'+str(time.time_ns()))
    with temporary.open('x',encoding='utf-8') as target:
        json.dump(value,target,indent=2,sort_keys=True)
    temporary.replace(path)


def profile_with_marker(profile):
    result = dict(profile)
    attributes = [entry for entry in profile['attributes'] if entry['name'] != MARKER]
    attributes.append({'name': MARKER, 'displayName': 'Development provisioning owner',
                       'permissions': {'view': ['admin'], 'edit': ['admin']}})
    result['attributes'] = attributes
    return result


def ensure_accounts(identity, plan):
    profile = identity.request(PREFIX+'/users/profile')
    if not (ROOT/'before-profile.json').exists():
        save(ROOT/'before-profile.json',profile)
    identity.request(PREFIX+'/users/profile','PUT',profile_with_marker(profile))
    for username, (role, poles) in ASSIGNMENTS.items():
        users = identity.request(PREFIX+'/users?exact=true&username='+urllib.parse.quote(username))
        details = plan['users'][username]
        if users:
            if len(users)!=1 or users[0].get('attributes',{}).get(MARKER)!=[STORY]:
                raise SetupError('An expected username is already owned by another identity; no adoption allowed')
            if details.get('id') and details['id']!=users[0]['id']:
                raise SetupError('Account identity changed; inspect privately')
        else:
            identity.request(PREFIX+'/users','POST',{
                'username': username, 'enabled': True,
                'firstName': username, 'lastName': 'LabSphere Development',
                'email': username+'@labsphere-dev.invalid', 'emailVerified': False,
                'attributes': {MARKER:[STORY], 'pole_codes':poles},
                'credentials':[{'type':'password','value':details['password'],'temporary':False}],
            })
            users=identity.request(PREFIX+'/users?exact=true&username='+urllib.parse.quote(username))
        if len(users)!=1:
            raise SetupError('Expected exactly one provisioned application user')
        user=users[0]
        details['id']=user['id']
        save(ROOT/'credentials.json',plan)
        if users and user.get('requiredActions'):
            # Resume only our unfinished provisioning, never a completed/human handoff.
            identity.request(PREFIX+'/users/'+user['id']+'/reset-password','PUT',
                             {'type':'password','value':details['password'],'temporary':False})
        path=PREFIX+'/users/'+user['id']+'/role-mappings/realm'
        assigned=identity.request(path)
        business=[entry for entry in assigned if entry['name'] in {entry[0] for entry in ASSIGNMENTS.values()}]
        if any(entry['name']!=role for entry in business):
            raise SetupError('Unexpected business role on managed account; no silent privilege replacement')
        if not any(entry['name']==role for entry in assigned):
            identity.request(path,'POST',[identity.request(PREFIX+'/roles/'+role)])
        current=identity.request(PREFIX+'/users/'+user['id'])
        if current.get('attributes',{}).get('pole_codes',[])!=poles:
            raise SetupError('Unexpected pole grants; inspect privately')
        print('DEVELOPMENT_ACCOUNT_PROVISIONED='+username+':'+role)


def require_initial_password_change(identity, plan):
    for username, details in plan['users'].items():
        if not details.get('id'):
            continue
        path=PREFIX+'/users/'+details['id']
        identity.request(path+'/reset-password','PUT',
                         {'type':'password','value':details['password'],'temporary':True})
        identity.request(path+'/logout','POST')
        current=identity.request(path)
        if 'UPDATE_PASSWORD' not in current.get('requiredActions',[]):
            raise SetupError('Initial password-change requirement not verified')
    print('INITIAL_PASSWORD_CHANGE_REQUIRED_FOR_ALL_ACCOUNTS')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true')
    args=parser.parse_args()
    if not args.apply:
        print(json.dumps({'story':STORY,'development_only':True,'assignments':ASSIGNMENTS},indent=2))
        return
    if os.name!='posix' or os.geteuid()!=0:
        raise SetupError('Apply only with sudo on the prepared development VM')
    os.umask(0o077)
    if STATE.is_symlink() or STATE.stat().st_uid!=0 or STATE.stat().st_mode & 0o077:
        raise SetupError('Require existing root-private identity parent')
    if ROOT.is_symlink() or (ROOT.exists() and (ROOT.stat().st_uid!=0 or ROOT.stat().st_mode & 0o077)):
        raise SetupError('Unsafe provisioning state')
    ROOT.mkdir(mode=0o700,exist_ok=True)
    if (ROOT/'completed.json').exists():
        print('DEVELOPMENT_ACCOUNTS_ALREADY_COMPLETED; no credentials or roles changed')
        return
    site=Path('/etc/nginx/sites-enabled/labsphere-http.conf')
    if site.is_symlink() or site.stat().st_uid!=0:
        raise SetupError('Require reviewed root-owned edge configuration')
    require_private_access_logging(site.read_text())
    credentials=ROOT/'credentials.json'
    if credentials.is_symlink():
        raise SetupError('Unsafe credentials state')
    if credentials.exists():
        if credentials.stat().st_uid!=0 or credentials.stat().st_mode & 0o077:
            raise SetupError('Credentials must stay root-private')
        plan=json.loads(credentials.read_text())
        if plan.get('story')!=STORY or set(plan.get('users',{}))!=set(ASSIGNMENTS):
            raise SetupError('Unexpected provisioning inventory')
    else:
        plan={'story':STORY,'development_only':True,'users':{
            name:{'role':role,'poles':poles,'password':secrets.token_urlsafe(32)}
            for name,(role,poles) in ASSIGNMENTS.items()}}
        save(credentials,plan)
    result=None
    with session() as identity:
        try:
            ensure_accounts(identity,plan)
            from validate_development_access import validate
            result=validate(plan,ROOT)
        finally:
            # Even a failed acceptance run must not leave reusable QA sessions.
            require_initial_password_change(identity,plan)
    if result is None:
        raise SetupError('No successful acceptance evidence')
    save(ROOT/'completed.json',{'story':STORY,'status':'passed','report':'acceptance.json',
                               'first_login_password_change':True,'temporary_admin_removed':True})
    print('DEVELOPMENT_ACCOUNT_AND_ROLE_ACCEPTANCE_PASSED')
    print('PRIVATE_CREDENTIAL_HANDOFF='+str(credentials))


if __name__=='__main__':
    try:
        main()
    except (SetupError,OSError,ValueError,KeyError,TypeError,urllib.error.URLError) as error:
        print(str(error) if isinstance(error,SetupError) else 'Provisioning failed; inspect private state; no secrets printed',file=sys.stderr)
        sys.exit(1)
