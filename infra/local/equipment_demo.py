#!/usr/bin/env python3
"""Prepare only the helper-owned laptop realm for the equipment browser demo."""

import json
import urllib.error
import urllib.parse
import urllib.request
from dev import (Project, LocalError, NoRedirect, create_or_check_secret,
                 private_directory, require)


class Identity:
    def __init__(self, project):
        port = project.ports['LABSPHERE_LOCAL_KEYCLOAK_PORT']
        self.base = f'http://localhost:{port}'
        self.token = None
        self.opener = urllib.request.build_opener(NoRedirect())
        password = (project.secret_dir / 'keycloak_admin_password').read_text().strip()
        form = urllib.parse.urlencode({'grant_type': 'password', 'client_id': 'admin-cli',
                                      'username': 'local-admin', 'password': password}).encode()
        self.token = self.request('/realms/master/protocol/openid-connect/token', 'POST', form,
                                  'application/x-www-form-urlencoded')['access_token']

    def request(self, path, method='GET', data=None, content_type='application/json'):
        body = data if isinstance(data, bytes) else json.dumps(data).encode() if data is not None else None
        headers = {'Content-Type': content_type}
        if self.token:
            headers['Authorization'] = 'Bearer ' + self.token
        request = urllib.request.Request(self.base + path, data=body, headers=headers, method=method)
        try:
            with self.opener.open(request, timeout=15) as response:
                raw = response.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            raise LocalError(f'Local Keycloak request failed (HTTP {error.code}); no credentials printed.') from None

    def admin(self, path, method='GET', data=None):
        return self.request('/admin/realms/cac/' + path, method, data)


def prepare(project):
    project.check_marker()
    project.select_docker()
    project.check_owned_resources()
    project.check_config()
    project.verify()
    identity = Identity(project)
    clients = identity.admin('clients?clientId=labsphere-frontend-dev')
    require(len(clients) == 1, 'Expected exactly one local frontend client.')
    client = clients[0]
    require(client.get('publicClient') and not client.get('directAccessGrantsEnabled'),
            'Expected the existing public PKCE browser client.')
    definition = json.loads((project.repo / 'infra/compose/keycloak/cac-realm.json').read_text())['clients'][0]
    # Persisted realms keep their existing client when the import file changes.
    for field in ('redirectUris', 'webOrigins'):
        existing_values = client.get(field) or []
        client[field] = list(dict.fromkeys(existing_values + definition[field]))
    client.setdefault('attributes', {})['post.logout.redirect.uris'] = (
        definition['attributes']['post.logout.redirect.uris'])
    identity.admin('clients/' + client['id'], 'PUT', client)
    existing = {mapper['name']: mapper for mapper in identity.admin('clients/' + client['id'] + '/protocol-mappers/models')}
    for mapper in definition['protocolMappers']:
        path = 'clients/' + client['id'] + '/protocol-mappers/models'
        if mapper['name'] in existing:
            mapper = dict(mapper, id=existing[mapper['name']]['id'])
            identity.admin(path + '/' + mapper['id'], 'PUT', mapper)
        else:
            identity.admin(path, 'POST', mapper)
    # Pole grants are administrator-owned attributes, never editable through Account UI.
    profile = identity.admin('users/profile')
    attributes = [entry for entry in profile['attributes'] if entry['name'] not in ('pole_codes', 'labsphere_demo')]
    attributes.append({'name': 'pole_codes', 'displayName': 'Authorized laboratory poles',
                       'multivalued': True, 'permissions': {'view': ['admin'], 'edit': ['admin']}})
    attributes.append({'name': 'labsphere_demo', 'permissions': {'view': ['admin'], 'edit': ['admin']}})
    profile['attributes'] = attributes
    identity.admin('users/profile', 'PUT', profile)
    directory = project.runtime / 'equipment-demo'
    private_directory(directory)
    for username, role, poles in (
        ('demo-equipment-director', 'DIRECTEUR', []),
        ('demo-equipment-technician', 'TECHNICIEN', ['CHIM']),
    ):
        users = identity.admin('users?exact=true&username=' + username)
        if users:
            require(len(users) == 1 and users[0].get('attributes', {}).get('labsphere_demo') == ['equipment'],
                    'Existing account is not owned by this demo; refusing to modify it.')
        password_file = directory / (username + '_password')
        require(not users or password_file.is_file(),
                'Demo account exists but its password file is missing; no password was changed.')
        create_or_check_secret(password_file)
        if not users:
            identity.admin('users', 'POST', {
                'username': username, 'enabled': True, 'emailVerified': True,
                'firstName': 'Demo', 'lastName': role, 'email': username + '@example.invalid',
                'attributes': {'labsphere_demo': ['equipment'], 'pole_codes': poles},
                'credentials': [{'type': 'password', 'temporary': False,
                                 'value': password_file.read_text().strip()}],
            })
            users = identity.admin('users?exact=true&username=' + username)
        identity.admin('users/' + users[0]['id'] + '/role-mappings/realm', 'POST',
                       [identity.admin('roles/' + role)])
        print(f'{username}: {role}; password file: {password_file}')
    print('EQUIPMENT_DEMO_READY: open http://localhost:5173 (local synthetic accounts only).')


if __name__ == '__main__':
    try:
        prepare(Project())
    except (LocalError, OSError, ValueError, KeyError) as error:
        print(str(error) if isinstance(error, LocalError) else 'Local demo setup failed; inspect local configuration.')
        raise SystemExit(1) from None
