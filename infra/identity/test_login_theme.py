"""Theme safety: native forms, local assets and bounded appearance-only changes."""
import json
from pathlib import Path
import tempfile
import unittest

import login_theme as t
from install_login_theme import MOUNT, theme_override
from configure_identity import SetupError
from check_login_theme import Browser, ThemeFailure

class LoginThemeTest(unittest.TestCase):
    def test_cookie_compatibility_is_limited_to_unprivileged_loopback_fixture(self):
        for origin in ('https://172.208.106.244','http://untrusted.invalid:18082','http://127.0.0.1:80',
                       'http://127.0.0.1','http://user:fixture@127.0.0.1:18082'):
            with self.assertRaises(ThemeFailure):
                Browser(origin)
        browser=Browser('http://127.0.0.1:18082')
        self.assertEqual(browser.origin,'http://127.0.0.1:18082')

    def test_bundle_inherits_native_forms_without_custom_credential_scripts(self):
        root=t.validate_bundle()
        props=(root/'login/theme.properties').read_text()
        self.assertIn('parent=keycloak.v2',props)
        self.assertIn('styles=css/styles.css css/labsphere-v4.css',props)
        self.assertNotIn('scripts=',props)
        self.assertFalse((root/'login/login.ftl').exists())
        self.assertFalse((root/'login/template.ftl').exists())
        for name in t.FILES:
            if name.endswith(('.css','.ftl','.properties')):
                value=(root/name).read_text(encoding='utf-8')
                self.assertNotIn('https://',value)
                self.assertNotIn('<form',value)
                self.assertNotIn('<script',value)
        self.assertIn('SIL OPEN FONT LICENSE',(root/'login/resources/fonts/OFL.txt').read_text())

    def test_settings_preserve_languages_and_do_not_change_authentication_policy(self):
        result=t.settings({'supportedLocales':['ar','fr'],'defaultLocale':'en','roles':['fixture']})
        self.assertEqual(set(result),set(t.FIELDS))
        self.assertEqual(result['supportedLocales'],['ar','en','fr'])
        self.assertEqual(result['defaultLocale'],'fr')
        self.assertEqual(result['loginTheme'],'labsphere')

    def test_mount_addition_preserves_operator_configuration_and_is_idempotent(self):
        before={'services':{'keycloak':{'environment':{'KC_HTTP_RELATIVE_PATH':'/auth'}}}}
        after=theme_override(before)
        self.assertNotIn('volumes',before['services']['keycloak'])
        self.assertEqual(after['services']['keycloak']['volumes'],[MOUNT])
        self.assertEqual(after['services']['keycloak']['environment'],before['services']['keycloak']['environment'])
        self.assertEqual(theme_override(after),after)
        for value in ({'source':'/foreign','target':MOUNT['target']},'/foreign:'+MOUNT['target']+':rw'):
            with self.assertRaises(SetupError):
                theme_override({'services':{'keycloak':{'volumes':[value]}}})

    def test_unexpected_theme_files_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            (root/'credential-script.js').write_text('fixture')
            with self.assertRaises(ValueError):
                t.validate_bundle(root)

    def test_fresh_local_and_azure_mounts_are_readonly_and_import_selects_theme(self):
        infra=Path(__file__).parents[1]
        realm=json.loads((infra/'compose/keycloak/cac-realm.json').read_text())
        self.assertEqual(realm['loginTheme'],'labsphere')
        for path in (infra/'compose/compose.yaml',infra/'local/compose.yaml'):
            self.assertIn('keycloak/themes/labsphere:/opt/keycloak/themes/labsphere:ro',path.read_text())
        override=json.loads((infra/'identity/azure-keycloak.override.json').read_text())
        self.assertEqual(override['services']['keycloak']['volumes'],[MOUNT])
