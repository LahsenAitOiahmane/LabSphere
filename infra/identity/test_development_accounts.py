"""Development assignments, safe protocol boundaries and first-login handoff."""
import base64
import json
from pathlib import Path
import unittest
from unittest.mock import Mock

import provision_development as p
from configure_identity import SetupError
from validate_development_access import LoginForm, PublicSession, ISSUER


class DevelopmentAccountTest(unittest.TestCase):
    def test_matrix_covers_five_business_roles_without_master_admin_grants(self):
        self.assertEqual({role for role,_ in p.ASSIGNMENTS.values()},
                         {'DIRECTEUR','QUALITE','RESPONSABLE_POLE','TECHNICIEN','UTILISATEUR'})
        self.assertEqual(p.ASSIGNMENTS['lahsen'],('DIRECTEUR',[]))
        for name in ('sultan','mohamed','qa-utilisateur'):
            self.assertEqual(p.ASSIGNMENTS[name][1],['DEVTESTA'])
        self.assertNotIn('lahsen-admin',p.ASSIGNMENTS)

    def test_marker_cannot_be_self_edited_and_unrelated_profile_is_preserved(self):
        original={'attributes':[{'name':'username'}],'groups':[{'name':'user-metadata'}]}
        result=p.profile_with_marker(original)
        self.assertEqual(len(original['attributes']),1)
        self.assertEqual(result['groups'],original['groups'])
        self.assertEqual(result['attributes'][-1]['permissions'],{'view':['admin'],'edit':['admin']})

    def test_no_credentials_sent_to_other_origin_or_plain_http(self):
        actor=PublicSession('example',{'role':'TECHNICIEN','poles':['DEVTESTA']})
        actor.opener=Mock()
        for url in ('http://172.208.106.244/auth/','https://untrusted.invalid/login',
                    'https://user:password@172.208.106.244/auth/'):
            with self.assertRaises(SetupError):
                actor.send(url,'POST',b'fixture')
        actor.opener.open.assert_not_called()

    def test_login_form_action_decodes_html_parameters(self):
        parser=LoginForm()
        parser.feed('<form id="kc-form-login" action="https://172.208.106.244/auth/login?a=1&amp;b=2">')
        self.assertEqual(parser.action,'https://172.208.106.244/auth/login?a=1&b=2')

    def test_unexpected_business_role_or_pole_claim_fails_acceptance(self):
        actor=PublicSession('example',{'role':'TECHNICIEN','poles':['DEVTESTA']})
        for roles,poles in ((['TECHNICIEN','DIRECTEUR'],['DEVTESTA']),(['TECHNICIEN'],['DEVTESTA','DEVTESTB'])):
            payload={'iss':ISSUER,'aud':'labsphere-api','realm_access':{'roles':roles},'pole_codes':poles}
            encoded=base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b'=').decode()
            actor.tokens={'access_token':'fixture.'+encoded+'.fixture'}
            with self.assertRaises(SetupError):
                actor.verify_claims()

    def test_handoff_requires_password_change_and_closes_only_managed_sessions(self):
        identity=Mock()
        identity.request.return_value={'requiredActions':['UPDATE_PASSWORD']}
        plan={'users':{'example':{'id':'owned-id','password':'fixture'},'not-created':{}}}
        p.require_initial_password_change(identity,plan)
        identity.request.assert_any_call(p.PREFIX+'/users/owned-id/reset-password','PUT',
            {'type':'password','value':'fixture','temporary':True})
        identity.request.assert_any_call(p.PREFIX+'/users/owned-id/logout','POST')
        self.assertEqual(identity.request.call_count,3)

    def test_public_oidc_acceptance_requires_query_free_logging_first(self):
        config=(Path(__file__).parents[1]/'edge/labsphere-https.conf').read_text()
        p.require_private_access_logging(config)
        for unsafe in (config.replace('$uri','$request_uri'),config.replace('$uri','$request'),
                       config.replace('$uri','$uri $query_string'),config.replace('$uri','$uri $request_body'),
                       config.replace('$uri','$uri $http_custom_secret'),config.replace('$uri','$uri ${args}'),
                       config.replace('$uri','$http_referer'),config.replace('labsphere_public;','combined;')):
            with self.assertRaises(SetupError):
                p.require_private_access_logging(unsafe)

    def test_existing_unowned_username_is_never_reset_or_given_a_role(self):
        identity=Mock()
        identity.request.side_effect=[{'attributes':[]},None,[{'id':'foreign-user','attributes':{}}]]
        plan={'users':{name:{'password':'fixture'} for name in p.ASSIGNMENTS}}
        from unittest.mock import patch
        with patch.object(p,'save'),patch.object(Path,'exists',return_value=False):
            with self.assertRaises(SetupError):
                p.ensure_accounts(identity,plan)
        for call in identity.request.call_args_list:
            self.assertNotIn('/reset-password',call.args[0])
            self.assertNotIn('/role-mappings/',call.args[0])
