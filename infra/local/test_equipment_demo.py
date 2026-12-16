"""Local demo ownership and immutable credential safeguards, without Docker."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import MagicMock, patch
import equipment_demo as demo


class DemoTest(unittest.TestCase):
    def project(self, root):
        project = MagicMock()
        project.runtime = root
        project.repo = Path(__file__).resolve().parents[2]
        return project

    def identity(self, users):
        identity = MagicMock()
        def admin(path, method='GET', data=None):
            if path.startswith('clients?'):
                return [{
                    'id': 'client', 'publicClient': True, 'directAccessGrantsEnabled': False,
                    'redirectUris': ['http://localhost:5173/*'],
                    'webOrigins': ['http://localhost:5173'],
                }]
            if path.endswith('/protocol-mappers/models') and method == 'GET':
                return []
            if path == 'users/profile' and method == 'GET':
                return {'attributes': [{'name': 'username'}]}
            if path.startswith('users?'):
                return users
            return None
        identity.admin.side_effect = admin
        return identity

    def test_refuses_to_adopt_existing_unowned_account(self):
        with tempfile.TemporaryDirectory() as directory:
            identity = self.identity([{'id': 'existing', 'attributes': {}}])
            with patch.object(demo, 'Identity', return_value=identity):
                with self.assertRaisesRegex(demo.LocalError, 'not owned'):
                    demo.prepare(self.project(Path(directory)))
            self.assertFalse(any(call.args[0].startswith('users/existing')
                                 for call in identity.admin.call_args_list))

    def test_refuses_to_generate_replacement_secret_for_existing_account(self):
        with tempfile.TemporaryDirectory() as directory:
            identity = self.identity([{'id': 'existing', 'attributes': {'labsphere_demo': ['equipment']}}])
            with patch.object(demo, 'Identity', return_value=identity):
                with self.assertRaisesRegex(demo.LocalError, 'password file is missing'):
                    demo.prepare(self.project(Path(directory)))
            self.assertFalse(list(Path(directory).rglob('*_password')))

    def test_updates_persisted_web_client_for_capacitor(self):
        with tempfile.TemporaryDirectory() as directory:
            identity = self.identity([{'id': 'existing', 'attributes': {}}])
            with patch.object(demo, 'Identity', return_value=identity):
                with self.assertRaisesRegex(demo.LocalError, 'not owned'):
                    demo.prepare(self.project(Path(directory)))
            client = next(call.args[2] for call in identity.admin.call_args_list
                          if call.args[:2] == ('clients/client', 'PUT'))
            self.assertEqual(client['redirectUris'], ['http://localhost:5173/*', 'https://localhost/*'])
            self.assertEqual(client['webOrigins'], ['http://localhost:5173', 'https://localhost'])
            self.assertEqual(client['attributes']['post.logout.redirect.uris'],
                             'http://localhost:5173/*##https://localhost/*')

    def test_realm_requires_pkce_and_has_access_token_only_mappers(self):
        realm = json.loads((Path(__file__).resolve().parents[1] / 'compose/keycloak/cac-realm.json').read_text())
        client = realm['clients'][0]
        self.assertFalse(client['directAccessGrantsEnabled'])
        self.assertEqual(client['attributes']['pkce.code.challenge.method'], 'S256')
        self.assertIn('https://localhost/*', client['redirectUris'])
        self.assertIn('https://localhost', client['webOrigins'])
        self.assertIn('https://localhost/*', client['attributes']['post.logout.redirect.uris'].split('##'))
        mappers = {entry['name']: entry for entry in client['protocolMappers']}
        self.assertEqual(mappers['labsphere-api-audience']['config']['included.custom.audience'], 'labsphere-api')
        self.assertEqual(mappers['labsphere-pole-codes']['config']['multivalued'], 'true')
        for entry in mappers.values():
            self.assertEqual(entry['config']['id.token.claim'], 'false')


if __name__ == '__main__':
    unittest.main()
