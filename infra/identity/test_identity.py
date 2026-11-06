"""Offline identity policy checks; real proxy/identity checks are separate."""
import json
from pathlib import Path
import unittest
from unittest.mock import Mock, patch
import tempfile

import configure_identity as c
import recover_admin as recovery


class IdentityPolicyTest(unittest.TestCase):
    def test_browser_client_has_no_password_grant_service_identity_or_wildcard_origin(self):
        client = c.client_definition()
        self.assertTrue(client['publicClient'])
        self.assertTrue(client['standardFlowEnabled'])
        self.assertFalse(client['directAccessGrantsEnabled'])
        self.assertFalse(client['implicitFlowEnabled'])
        self.assertFalse(client['serviceAccountsEnabled'])
        self.assertEqual(client['attributes']['pkce.code.challenge.method'], 'S256')
        self.assertEqual(client['redirectUris'], [c.ORIGIN + '/*'])
        self.assertEqual(client['webOrigins'], [c.ORIGIN])
        self.assertNotIn('secret', client)

    def test_profile_preserves_other_fields_and_removes_self_grant_permission(self):
        original = {'attributes': [{'name': 'username'}, {'name': 'pole_codes',
                     'permissions': {'edit': ['user']}}], 'groups': [{'name': 'other'}]}
        profile = c.profile_definition(original)
        self.assertEqual(profile['groups'], original['groups'])
        pole = next(entry for entry in profile['attributes'] if entry['name'] == 'pole_codes')
        self.assertEqual(pole['permissions'], {'view': ['admin'], 'edit': ['admin']})
        self.assertEqual(len(original['attributes']), 2)

    def test_mapper_audience_and_admin_owned_multivalued_poles(self):
        audience, poles = c.mappers()
        self.assertEqual(audience['config']['included.custom.audience'], 'labsphere-api')
        self.assertEqual(poles['config']['user.attribute'], 'pole_codes')
        self.assertEqual(poles['config']['multivalued'], 'true')

    def test_vm_paths_and_health_are_separate_from_private_admin(self):
        override = json.loads((Path(__file__).parent / 'azure-keycloak.override.json').read_text())
        env = override['services']['keycloak']['environment']
        self.assertEqual(env['KC_HTTP_RELATIVE_PATH'], '/auth')
        self.assertEqual(env['KC_HTTP_MANAGEMENT_RELATIVE_PATH'], '/')
        self.assertEqual(env['KC_HOSTNAME_ADMIN'], 'http://localhost:18081/auth')
        self.assertEqual(env['KC_PROXY_HEADERS'], 'xforwarded')
        self.assertEqual(env['KC_PROXY_TRUSTED_ADDRESSES'], '127.0.0.1,172.19.0.1')

    def test_proxy_denies_other_realms_admin_and_spoofed_forward_headers(self):
        edge = (Path(__file__).parents[1] / 'edge/labsphere-https.conf').read_text()
        self.assertIn('realms/cac/', edge)
        self.assertIn('location /auth/ { return 404; }', edge)
        self.assertIn('proxy_set_header X-Forwarded-Host 172.208.106.244;', edge)
        self.assertIn('proxy_set_header Forwarded "";', edge)
        self.assertIn('alias /etc/labsphere-edge/frontend-auth.json;', edge)
        self.assertNotIn('proxy_pass http://keycloak:', edge)


class RecoveryBoundaryTest(unittest.TestCase):
    def test_recovery_refuses_captured_noninteractive_execution(self):
        with patch('sys.argv', ['recover_admin.py']), patch('sys.stdin.isatty', return_value=False):
            with self.assertRaises(c.SetupError):
                recovery.main()

    def test_cleanup_refuses_unrelated_client_before_authentication(self):
        with patch.object(recovery, 'authenticate_service') as authenticate:
            with self.assertRaises(c.SetupError):
                recovery.cleanup({'clientId': 'existing-important-client', 'secret': 'not-used'})
            authenticate.assert_not_called()

    def test_cleanup_checks_identity_and_absence_before_removing_private_state(self):
        record = {'clientId': 'labsphere-recovery-1793889082574912967', 'secret': 'not-used'}
        identity = Mock()
        identity.request.side_effect = [[{'id': 'owned', 'clientId': record['clientId']}], None]
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory) / 'recovery-private.json'
            state.write_text('private-test-state')
            with patch.object(recovery, 'RECOVERY', state), patch.object(recovery, 'authenticate_service', return_value=identity), patch.object(recovery, 'run', return_value='1'):
                with self.assertRaises(c.SetupError):
                    recovery.cleanup(record)
                self.assertTrue(state.exists(), 'Keep recovery evidence until actual account absence verified')
        identity.request.assert_any_call('/admin/realms/master/clients/owned', 'DELETE')

    def test_absent_recovery_account_can_be_cleaned_without_a_credential_grant(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory) / 'recovery-private.json'
            state.write_text('private-test-state')
            with patch.object(recovery, 'RECOVERY', state), patch.object(recovery, 'run', return_value='0'), patch.object(recovery, 'authenticate_service') as authenticate:
                recovery.cleanup({'clientId': 'labsphere-recovery-1793889082574912967'})
                authenticate.assert_not_called()
                self.assertFalse(state.exists())
