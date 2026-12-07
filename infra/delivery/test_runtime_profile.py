"""Operator profile cannot weaken the accepted-source or private runtime gates."""
import json
from pathlib import Path
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import delivery as d


class RuntimeProfileTest(unittest.TestCase):
    def test_broker_opt_in_mounts_only_the_two_service_credentials(self):
        images = {name: 'sha256:' + 'c' * 64 for name in [*d.MODULES, 'frontend']}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            marker = root / 'enabled'
            marker.write_bytes(b'enabled\n')
            secrets = root / 'secrets'
            secrets.mkdir()
            for domain in ('maintenance', 'stock'):
                (secrets / f'{domain}_rabbitmq_password').touch()
            stat = Path.stat

            def fixture_stat(path, *args, **kwargs):
                result = stat(path, *args, **kwargs)
                if path.parent == secrets:
                    return SimpleNamespace(st_uid=0, st_mode=0o100444)
                return result

            with patch.object(d, 'runtime_profile', return_value={'version': 1}), \
                 patch.object(d, 'PIECE_USED_ENABLED', marker), patch.object(d, 'SERVICE_SECRETS', secrets), \
                 patch.object(d, 'protected'), patch.object(Path, 'stat', fixture_stat):
                result = d.operator_manifest(images)
            for name, service in result['services'].items():
                domain = name.removesuffix('-service')
                if domain in {'maintenance', 'stock'}:
                    secret = f'{domain}_rabbitmq_password'
                    self.assertEqual(service['secrets'], [f'{domain}_db_password', secret])
                    self.assertEqual(service['environment']['PIECE_USED_DELIVERY_ENABLED'], 'true')
                    self.assertEqual(result['secrets'][secret]['file'], str(secrets / secret))
                else:
                    self.assertFalse(any('rabbitmq' in item for item in service.get('secrets', [])))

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

    def test_profile_preserves_service_secret_isolation_and_sets_fixed_oidc_endpoints(self):
        images = {name: 'sha256:' + 'c' * 64 for name in [*d.MODULES, 'frontend']}
        with patch.object(d, 'runtime_profile', return_value={'version': 1, 'profile': 'azure-equipment-v1'}):
            result = d.operator_manifest(images)
        self.assertEqual(result['secrets'], d.manifest(images)['secrets'])
        for name, service in result['services'].items():
            self.assertTrue(service['ports'][0].startswith('127.0.0.1:'))
            self.assertTrue(service['read_only'])
            self.assertEqual(service['cap_drop'], ['ALL'])
            self.assertNotIn('volumes', service)
            if name in {'equipment-service', 'maintenance-service', 'calibration-service',
                        'stock-service'}:
                domain = name.removesuffix('-service')
                self.assertEqual(service['secrets'], [f'{domain}_db_password'])
                self.assertEqual(service['environment'][f'{domain.upper()}_SECRETS_DIR'], '/run/secrets/')
            else:
                self.assertNotIn('secrets', service)
            if name != 'frontend':
                self.assertEqual(service['environment']['OIDC_ISSUER_URI'],
                                 'https://172.208.106.244/auth/realms/cac')
                self.assertEqual(service['environment']['OIDC_JWK_SET_URI'],
                                 'http://keycloak:8080/auth/realms/cac/protocol/openid-connect/certs')
        self.assertEqual(result['services']['api-gateway']['environment']['EQUIPMENT_SERVICE_URL'],
                         'http://equipment-service:8080')
