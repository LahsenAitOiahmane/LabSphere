#!/usr/bin/env python3
"""Add one local demo account per remaining laboratory role (laptop realm only).

equipment_demo.py already prepares the director and a CHIM technician. This
adds Quality, a CHIM pole manager and a CHIM simple user so every role-based
menu can be checked in a browser. Same safeguards: only the helper-owned local
realm, refusal to touch an account not marked as a demo account, passwords
generated into private files and never printed.

Usage from the repository root:
    py -3 infra/local/role_demo.py [--project labsphere-local-uca]
"""

import argparse

from dev import LocalError, Project, create_or_check_secret, private_directory, require
from equipment_demo import Identity, prepare

ACCOUNTS = (
    ('demo-quality', 'QUALITE', [], 'Nadia', 'Qualité'),
    ('demo-pole-manager', 'RESPONSABLE_POLE', ['CHIM'], 'Amina', 'Responsable Chimie'),
    ('demo-user', 'UTILISATEUR', ['CHIM'], 'Karim', 'Utilisateur Chimie'),
)
MARKER = 'roles'


def add_role_accounts(project):
    prepare(project)  # realm mappers, admin-only attributes, director and technician
    identity = Identity(project)
    directory = project.runtime / 'equipment-demo'
    private_directory(directory)
    for username, role, poles, first, last in ACCOUNTS:
        users = identity.admin('users?exact=true&username=' + username)
        if users:
            require(len(users) == 1 and users[0].get('attributes', {}).get('labsphere_demo') == [MARKER],
                    'Existing account is not owned by this demo; refusing to modify it.')
        password_file = directory / (username + '_password')
        require(not users or password_file.is_file(),
                'Demo account exists but its password file is missing; no password was changed.')
        create_or_check_secret(password_file)
        if not users:
            identity.admin('users', 'POST', {
                'username': username, 'enabled': True, 'emailVerified': True,
                'firstName': first, 'lastName': last, 'email': username + '@example.invalid',
                'attributes': {'labsphere_demo': [MARKER], 'pole_codes': poles},
                'credentials': [{'type': 'password', 'temporary': False,
                                 'value': password_file.read_text().strip()}],
            })
            users = identity.admin('users?exact=true&username=' + username)
        identity.admin('users/' + users[0]['id'] + '/role-mappings/realm', 'POST',
                       [identity.admin('roles/' + role)])
        print(f'{username}: {role}; password file: {password_file}')
    print('ROLE_DEMO_READY: five local demo roles available at http://localhost:5173')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--project', default='labsphere-local', help='isolated local project name')
    try:
        add_role_accounts(Project(parser.parse_args().project))
    except (LocalError, OSError, ValueError, KeyError) as error:
        print(str(error) if isinstance(error, LocalError) else 'Local demo setup failed; inspect local configuration.')
        raise SystemExit(1) from None
