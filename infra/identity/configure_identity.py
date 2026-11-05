#!/usr/bin/env python3
"""Private interactive operator setup; preserves existing administrator MFA."""
import getpass
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ORIGIN = 'https://172.208.106.244'
BASE = 'http://127.0.0.1:8081/auth'
CLIENT = 'labsphere-frontend-azure'
PRIVATE_ADMIN = 'http://localhost:18081/auth'
STATE = Path('/srv/labsphere/config/identity')


class SetupError(Exception):
    """Safe diagnostics; never echo a response/token/credential."""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def client_definition():
    return {
        'clientId': CLIENT, 'name': 'LabSphere Azure development frontend',
        'enabled': True, 'protocol': 'openid-connect', 'publicClient': True,
        'standardFlowEnabled': True, 'implicitFlowEnabled': False,
        'directAccessGrantsEnabled': False, 'serviceAccountsEnabled': False,
        'redirectUris': [ORIGIN + '/*'], 'webOrigins': [ORIGIN],
        'attributes': {'pkce.code.challenge.method': 'S256',
                       'post.logout.redirect.uris': ORIGIN + '/*'},
    }


def mappers():
    return [
        {'name': 'labsphere-api-audience', 'protocol': 'openid-connect',
         'protocolMapper': 'oidc-audience-mapper',
         'config': {'included.custom.audience': 'labsphere-api',
                    'access.token.claim': 'true', 'id.token.claim': 'false'}},
        {'name': 'labsphere-pole-codes', 'protocol': 'openid-connect',
         'protocolMapper': 'oidc-usermodel-attribute-mapper',
         'config': {'user.attribute': 'pole_codes', 'claim.name': 'pole_codes',
                    'jsonType.label': 'String', 'multivalued': 'true',
                    'access.token.claim': 'true', 'id.token.claim': 'false',
                    'userinfo.token.claim': 'false'}},
    ]


def profile_definition(profile):
    # Preserve unrelated profile fields and attributes; no user self-granting poles.
    profile = dict(profile)
    attributes = [entry for entry in profile['attributes'] if entry['name'] != 'pole_codes']
    attributes.append({'name': 'pole_codes', 'displayName': 'Authorized laboratory poles',
                       'multivalued': True, 'permissions': {'view': ['admin'], 'edit': ['admin']}})
    profile['attributes'] = attributes
    return profile


class Identity:
    def __init__(self):
        self.token = None
        self.opener = urllib.request.build_opener(NoRedirect())

    def request(self, path, method='GET', data=None, form=False):
        if not path.startswith(('/admin/realms/', '/realms/master/protocol/openid-connect/token')):
            raise SetupError('Unexpected operator endpoint')
        body = (urllib.parse.urlencode(data).encode() if form else json.dumps(data).encode()) if data is not None else None
        headers = {'Content-Type': 'application/x-www-form-urlencoded' if form else 'application/json'}
        if self.token:
            headers['Authorization'] = 'Bearer ' + self.token
        try:
            with self.opener.open(urllib.request.Request(BASE + path, data=body,
                                                        headers=headers, method=method), timeout=20) as response:
                raw = response.read(2 * 1024 * 1024 + 1)
                if len(raw) > 2 * 1024 * 1024:
                    raise SetupError('Unexpectedly large identity response')
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            raise SetupError(f'Identity operation failed (HTTP {error.code}); no response or credentials printed') from None

    def authenticate(self, password, otp):
        if not re.fullmatch(r'[0-9]{6,8}', otp):
            raise SetupError('Enter the current authenticator code in the hidden prompt')
        result = self.request('/realms/master/protocol/openid-connect/token', 'POST',
                              {'grant_type': 'password', 'client_id': 'admin-cli',
                               'username': 'lahsen-admin', 'password': password, 'totp': otp}, form=True)
        self.token = result['access_token']


def apply(identity, snapshot):
    prefix = '/admin/realms/cac'
    clients = identity.request(prefix + '/clients?clientId=' + CLIENT)
    if len(clients) > 1 or (clients and not clients[0].get('publicClient')):
        raise SetupError('Unexpected existing Azure client; refusing to replace it')
    profile = identity.request(prefix + '/users/profile')
    realm = identity.request(prefix)
    master = identity.request('/admin/realms/master')
    before = {'client': clients, 'profile': profile, 'cac_sslRequired': realm['sslRequired'],
              'master_attributes': master.get('attributes', {})}
    with snapshot.open('x', encoding='utf-8') as target:
        json.dump(before, target, indent=2)
    definition = client_definition()
    if clients:
        definition = dict(clients[0], **definition)
        identity.request(prefix + '/clients/' + clients[0]['id'], 'PUT', definition)
    else:
        identity.request(prefix + '/clients', 'POST', definition)
    client = identity.request(prefix + '/clients?clientId=' + CLIENT)
    if len(client) != 1:
        raise SetupError('Expected exactly one Azure client after configuration')
    path = prefix + '/clients/' + client[0]['id'] + '/protocol-mappers/models'
    existing = {entry['name']: entry for entry in identity.request(path)}
    for mapper in mappers():
        if mapper['name'] in existing:
            current = existing[mapper['name']]
            identity.request(path + '/' + current['id'], 'PUT', dict(mapper, id=current['id']))
        else:
            identity.request(path, 'POST', mapper)
    identity.request(prefix + '/users/profile', 'PUT', profile_definition(profile))
    identity.request(prefix, 'PUT', {'sslRequired': 'external'})
    configured = identity.request(prefix + '/clients?clientId=' + CLIENT)[0]
    for key, expected in client_definition().items():
        if key != 'attributes' and configured.get(key) != expected:
            raise SetupError('Azure client verification failed')
    for key, expected in client_definition()['attributes'].items():
        if configured['attributes'].get(key) != expected:
            raise SetupError('Azure PKCE/logout verification failed')
    actual_profile = identity.request(prefix + '/users/profile')
    actual_poles = [entry for entry in actual_profile['attributes'] if entry['name'] == 'pole_codes']
    if len(actual_poles) != 1 or actual_poles[0].get('permissions') != {'view': ['admin'], 'edit': ['admin']} or not actual_poles[0].get('multivalued'):
        raise SetupError('Administrator-controlled pole profile verification failed')
    actual_mappers = {entry['name']: entry for entry in identity.request(path)}
    for expected in mappers():
        actual = actual_mappers.get(expected['name'], {})
        if actual.get('protocolMapper') != expected['protocolMapper'] or any(
                actual.get('config', {}).get(key) != value for key, value in expected['config'].items()):
            raise SetupError('Audience/pole mapper verification failed')
    # Apply last: changing master's issuer must not invalidate our token mid-setup.
    attributes = dict(master.get('attributes', {}), frontendUrl=PRIVATE_ADMIN)
    identity.request('/admin/realms/master', 'PUT', {'attributes': attributes})
    return configured


def record_ready(snapshot):
    result = {'profile': 'azure-equipment-v1', 'clientId': CLIENT, 'configured': True,
              'origin': ORIGIN, 'snapshot': snapshot.name}
    temporary = STATE / ('ready-' + str(time.time_ns()) + '.json')
    temporary.write_text(json.dumps(result), encoding='utf-8')
    temporary.replace(STATE / 'ready.json')


def main():
    if os.name != 'posix' or os.geteuid() != 0 or not sys.stdin.isatty() or not sys.stdout.isatty():
        raise SetupError('Run with sudo in your own interactive SSH terminal; never pass credentials as arguments')
    os.umask(0o077)
    if STATE.is_symlink():
        raise SetupError('Unsafe identity state directory')
    STATE.mkdir(mode=0o700, exist_ok=True)
    if STATE.stat().st_uid != 0 or STATE.stat().st_mode & 0o077:
        raise SetupError('Identity state must be root-owned mode0700')
    password = getpass.getpass('Existing lahsen-admin password (hidden): ')
    otp = getpass.getpass('Current authenticator code (hidden): ')
    identity = Identity()
    identity.authenticate(password, otp)
    del password, otp
    snapshot = STATE / ('before-client-' + str(time.time_ns()) + '.json')
    if (STATE / 'ready.json').exists():
        (STATE / 'ready.json').rename(STATE / ('previous-ready-' + str(time.time_ns()) + '.json'))
    apply(identity, snapshot)
    # Store only a sanitized result; tokens and password remain in process memory.
    record_ready(snapshot)
    print('AZURE_IDENTITY_CONFIGURED_AND_VERIFIED; existing administrator MFA retained')


if __name__ == '__main__':
    try:
        main()
    except (SetupError, OSError, ValueError, KeyError, TypeError, urllib.error.URLError) as error:
        print(str(error) if isinstance(error, SetupError) else 'Identity setup failed; inspect privately; no credentials printed', file=sys.stderr)
        sys.exit(1)
