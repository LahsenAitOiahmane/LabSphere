"""Operator profile cannot weaken the accepted-source or private runtime gates."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import delivery as d


class RuntimeProfileTest(unittest.TestCase):
    def test_absent_profile_preserves_defaults(self):
        with tempfile.TemporaryDirectory() as directory:
            self.assertIsNone(d.runtime_profile(Path(directory) / 'missing.json'))

    def test_only_exact_profile_and_private_regular_file_allowed(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / 'runtime.json'
            for value in ({}, {'version': True, 'profile': 'azure-equipment-v1'},
                          {'version': 1, 'profile': 'custom'},
                          {'version': 1, 'profile': 'azure-equipment-v1', 'url': 'http://evil'}):
                target.write_text(json.dumps(value))
                with patch.object(d, 'protected') as guard, self.assertRaises(d.DeliveryError):
                    d.runtime_profile(target)
                guard.assert_called_once_with(target)
            target.write_text('{"version":1,"profile":"azure-equipment-v1"}')
            with patch.object(d, 'protected'):
                self.assertEqual(d.runtime_profile(target)['version'], 1)

    def test_profile_adds_only_required_service_secret_and_fixed_endpoints(self):
        images = {name: 'sha256:' + 'c' * 64 for name in [*d.MODULES, 'frontend']}
        with patch.object(d, 'runtime_profile', return_value={'version': 1, 'profile': 'azure-equipment-v1'}):
            result = d.operator_manifest(images)
        owners = {'equipment-service': 'equipment', 'maintenance-service': 'maintenance',
                  'calibration-service': 'calibration', 'stock-service': 'stock'}
        self.assertEqual(set(result['secrets']), {f'{s}_db_password' for s in owners.values()})
        for name, service in result['services'].items():
            self.assertTrue(service['ports'][0].startswith('127.0.0.1:'))
            self.assertTrue(service['read_only'])
            self.assertEqual(service['cap_drop'], ['ALL'])
            self.assertNotIn('volumes', service)
            if name in owners:
                self.assertEqual(service['secrets'], [f'{owners[name]}_db_password'])
                self.assertEqual(service['environment'][f'{owners[name].upper()}_SECRETS_DIR'],
                                 '/run/secrets/')
            else:
                self.assertNotIn('secrets', service)
            if name != 'frontend':
                self.assertEqual(service['environment']['OIDC_ISSUER_URI'],
                                 'https://172.208.106.244/auth/realms/cac')
                self.assertEqual(service['environment']['OIDC_JWK_SET_URI'],
                                 'http://keycloak:8080/auth/realms/cac/protocol/openid-connect/certs')
        self.assertEqual(result['services']['api-gateway']['environment']['EQUIPMENT_SERVICE_URL'],
                         'http://equipment-service:8080')
