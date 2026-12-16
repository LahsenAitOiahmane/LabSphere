"""Read-only public OIDC boundary checks; no credentials or insecure TLS mode."""
import argparse
import base64
import hashlib
import json
import re
import secrets
import urllib.error
import urllib.parse
import urllib.request

ORIGIN = 'https://172.208.106.244'
ISSUER = ORIGIN + '/auth/realms/cac'


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def get(path, headers=None):
    request = urllib.request.Request(ORIGIN + path, headers=headers or {})
    try:
        with urllib.request.build_opener(NoRedirect()).open(request, timeout=15) as response:
            return response.status, response.headers, response.read(2 * 1024 * 1024)
    except urllib.error.HTTPError as error:
        return error.code, error.headers, error.read(2 * 1024 * 1024)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--client-ready', action='store_true')
    parser.add_argument('--theme-ready', action='store_true')
    args = parser.parse_args()
    code, headers, body = get('/auth-config.json')
    assert code == 200 and any('no-store' in value for value in headers.get_all('Cache-Control', []))
    config = json.loads(body)
    assert config == {'url': ORIGIN + '/auth', 'realm': 'cac', 'clientId': 'labsphere-frontend-azure'}
    assert headers.get('X-Content-Type-Options') == 'nosniff'
    for extra in ({}, {'X-Forwarded-Host': 'untrusted.invalid', 'X-Forwarded-Proto': 'http',
                      'Forwarded': 'host=untrusted.invalid;proto=http'}):
        code, _, body = get('/auth/realms/cac/.well-known/openid-configuration', extra)
        assert code == 200
        discovery = json.loads(body)
        assert discovery['issuer'] == ISSUER
        for key in ('authorization_endpoint', 'token_endpoint', 'jwks_uri', 'end_session_endpoint'):
            assert discovery[key].startswith(ISSUER + '/protocol/openid-connect/')
    assert get('/auth/realms/cac/protocol/openid-connect/certs')[0] == 200
    for path in ('/auth/admin/', '/auth/realms/master/.well-known/openid-configuration',
                 '/auth/realms/master/protocol/openid-connect/auth', '/auth/health/ready',
                 '/auth/metrics', '/auth/realms/cac/account/', '/realms/cac/', '/admin/'):
        assert get(path)[0] == 404, path
    if args.client_ready or args.theme_ready:
        verifier = secrets.token_urlsafe(48)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
        query = urllib.parse.urlencode({'client_id': config['clientId'], 'response_type': 'code',
                                       'redirect_uri': ORIGIN + '/?module=equipment', 'scope': 'openid',
                                       'code_challenge': challenge, 'code_challenge_method': 'S256',
                                       'state': secrets.token_urlsafe(24)})
        code, _, body = get('/auth/realms/cac/protocol/openid-connect/auth?' + query)
        assert code == 200 and b'kc-form-login' in body
        assets = re.findall(r'(?:src|href)="(/auth/resources/[^"<>]+)"', body.decode())
        assert assets
        for asset in assets:
            assert get(asset)[0] == 200, 'Login static resource inaccessible'
        if args.theme_ready:
            assert b'LabSphere' in body and b'labsphere-footer' in body
            styles=[asset for asset in assets if asset.endswith('/css/labsphere-v4.css')]
            assert len(styles)==1, 'Expected LabSphere login theme'
            status,_,css=get(styles[0])
            assert status==200 and b'#087f73' in css
            prefix=styles[0].rsplit('/css/',1)[0]
            for relative in ('img/labsphere-mark.svg','fonts/ibm-plex-sans-latin-400-normal.woff2',
                             'fonts/ibm-plex-sans-latin-500-normal.woff2','fonts/ibm-plex-sans-latin-600-normal.woff2'):
                assert get(prefix+'/'+relative)[0]==200, 'Theme asset unavailable'
    print('PUBLIC_IDENTITY_BOUNDARIES_OK' + ('; PKCE login page/assets available' if args.client_ready or args.theme_ready else '; client setup not asserted')
          + ('; LabSphere theme assets available' if args.theme_ready else ''))


if __name__ == '__main__':
    main()
