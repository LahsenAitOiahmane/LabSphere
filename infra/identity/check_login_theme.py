#!/usr/bin/env python3
"""Real inherited Keycloak theme flows in a disposable loopback-only container."""
import argparse
import base64
import hashlib
from html.parser import HTMLParser
import hmac
import http.cookiejar
import json
from pathlib import Path
import secrets
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

from login_theme import SOURCE, validate_bundle
from configure_identity import NoRedirect

IMAGE='quay.io/keycloak/keycloak:26.8.0@sha256:27b3230fbabb8c9ff3c66c864cf09dcd8a41aca82e5100679d109ef0eeb05741'

class ThemeFailure(RuntimeError):
    """Only fixed, non-sensitive test-step descriptions may be displayed."""

def require(ok,step):
    if not ok:
        raise ThemeFailure('Disposable theme acceptance failed: '+step+'; no response/credential printed')

class Form(HTMLParser):
    def __init__(self):
        super().__init__()
        self.actions=[]
        self.fields={}
    def handle_starttag(self,tag,attrs):
        values=dict(attrs)
        if tag=='form':
            self.actions.append(values.get('action'))
        if tag=='input' and values.get('name') and values.get('type')=='hidden':
            self.fields[values['name']]=values.get('value','')

class Browser:
    def __init__(self,origin):
        parsed=urllib.parse.urlsplit(origin)
        require(parsed.port is not None and 1024<=parsed.port<=65535 and
                origin=='http://127.0.0.1:'+str(parsed.port),'loopback-only disposable browser')
        self.origin=origin
        # Browsers treat loopback as trustworthy and accept Keycloak's Secure
        # cookies there. Python CookieJar otherwise drops them on HTTP. This
        # exception is confined to this generated loopback fixture, never Azure.
        policy=http.cookiejar.DefaultCookiePolicy(secure_protocols=('https','wss','http'))
        self.cookies=http.cookiejar.CookieJar(policy)
        self.opener=urllib.request.build_opener(NoRedirect(),urllib.request.HTTPCookieProcessor(self.cookies))
    def request(self,url,form=None):
        require(url.startswith(self.origin+'/'),'fixed fixture origin')
        body=urllib.parse.urlencode(form).encode() if form is not None else None
        request=urllib.request.Request(url,data=body,headers={'Origin':self.origin} if form is not None else {})
        try:
            with self.opener.open(request,timeout=15) as response:
                return response.status,response.headers,response.read()
        except urllib.error.HTTPError as error:
            return error.code,error.headers,error.read()
    def submit(self,html,fields):
        parser=Form()
        parser.feed(html.decode())
        require(len(parser.actions)==1 and bool(parser.actions[0]),'one native form action')
        return self.request(parser.actions[0],dict(parser.fields,**fields))
    def page(self,result):
        for _ in range(5):
            status,headers,html=result
            if status not in (302,303) or urllib.parse.urlsplit(headers.get('Location','')).path=='/fixture-callback':
                return result
            result=self.request(headers['Location'])
        raise ThemeFailure('Unexpected fixture redirect chain')

def totp(secret):
    # Keycloak's native hidden totpSecret is raw text; totpSecretEncoded is the
    # separate Base32 value shown for manual enrollment. Never export either.
    key=secret.encode('utf-8')
    digest=hmac.new(key,struct.pack('>Q',int(time.time())//30),hashlib.sha1).digest()
    offset=digest[-1]&15
    return str((struct.unpack('>I',digest[offset:offset+4])[0]&0x7fffffff)%1000000).zfill(6)

def test(origin,password):
    browser=Browser(origin)
    issuer=origin+'/realms/labsphere-theme-fixture'
    verifier=secrets.token_urlsafe(48)
    challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
    state=secrets.token_urlsafe(24)
    callback=origin+'/fixture-callback'
    query=urllib.parse.urlencode({'client_id':'theme-fixture','response_type':'code','scope':'openid',
          'redirect_uri':callback,'code_challenge':challenge,'code_challenge_method':'S256','state':state})
    status,_,html=browser.request(issuer+'/protocol/openid-connect/auth?'+query)
    require(status==200 and b'labsphere-footer' in html and b'kc-form-login' in html,'themed native login')
    require(b'labsphere-v3.css' in html and b'LabSphere' in html,'branded resources')
    status,_,html=browser.page(browser.submit(html,{'username':'theme-fixture','password':'deliberately-invalid-fixture'}))
    reasons=','.join(word+':'+str(word.encode() in html.lower()) for word in ('cookie','expired','https','invalid'))
    require(status==200 and b'kc-form-login' in html and (b'aria-invalid="true"' in html or b'input-error' in html),
            'invalid credential feedback status='+str(status)+' login_form='+str(b'kc-form-login' in html)+' invalid_marker='+str(b'aria-invalid="true"' in html)+' categories='+reasons)
    status,headers,html=browser.page(browser.submit(html,{'username':'theme-fixture','password':password}))
    completed=set()
    mfa_secret=None
    enrollment_tick=None
    # Required-action priority belongs to Keycloak, not to the import list order.
    for _ in range(3):
        if status in (302,303):
            break
        require(status==200 and b'labsphere-footer' in html,'themed required action')
        if b'name="password-new"' in html:
            require('password' not in completed,'password action only once')
            new=secrets.token_urlsafe(24)
            fields={'password-new':new,'password-confirm':new}
            completed.add('password')
        elif b'name="totp"' in html:
            require('mfa' not in completed,'MFA action only once')
            parser=Form()
            parser.feed(html.decode())
            require(bool(parser.fields.get('totpSecret')),'native MFA enrollment secret')
            mfa_secret=parser.fields['totpSecret']
            enrollment_tick=int(time.time())//30
            fields={'totp':totp(mfa_secret),'userLabel':'Disposable fixture'}
            completed.add('mfa')
        else:
            raise ThemeFailure('Unexpected disposable required-action page')
        status,headers,html=browser.page(browser.submit(html,fields))
    require(status in (302,303) and completed=={'password','mfa'},'password change and MFA complete')
    location=urllib.parse.urlsplit(headers.get('Location',''))
    returned=urllib.parse.parse_qs(location.query)
    require(location.path=='/fixture-callback' and returned.get('state')==[state] and bool(returned.get('code')),'PKCE callback/state')
    status,_,body=browser.request(issuer+'/protocol/openid-connect/token',{'grant_type':'authorization_code',
        'client_id':'theme-fixture','code':returned['code'][0],'redirect_uri':callback,'code_verifier':verifier})
    tokens=json.loads(body)
    require(status==200 and bool(tokens.get('access_token')),'PKCE exchange after required actions')
    status,_,body=browser.request(issuer+'/protocol/openid-connect/token',{'grant_type':'refresh_token',
        'client_id':'theme-fixture','refresh_token':tokens['refresh_token']})
    require(status==200,'refresh')
    tokens=json.loads(body)
    query=urllib.parse.urlencode({'id_token_hint':tokens['id_token'],'client_id':'theme-fixture','post_logout_redirect_uri':callback})
    status,_,_=browser.request(issuer+'/protocol/openid-connect/logout?'+query)
    require(status in (302,303),'logout')
    fresh=Browser(origin)
    auth_query=urllib.parse.urlencode({'client_id':'theme-fixture','response_type':'code','scope':'openid',
        'redirect_uri':callback,'code_challenge':challenge,'code_challenge_method':'S256','state':state})
    status,_,html=fresh.request(issuer+'/protocol/openid-connect/auth?'+auth_query)
    require(status==200 and b'kc-form-login' in html,'fresh login after logout')
    status,headers,html=fresh.page(fresh.submit(html,{'username':'theme-fixture','password':new}))
    require(status==200 and b'name="otp"' in html and b'labsphere-footer' in html,'themed MFA challenge')
    status,headers,html=fresh.page(fresh.submit(html,{'otp':'invalid-fixture-code'}))
    require(status==200 and b'name="otp"' in html,'invalid MFA code rejected')
    # Enrollment consumes the current OTP under native replay protection. Wait
    # for a fresh time step rather than weakening the realm's OTP policy.
    if int(time.time())//30==enrollment_tick:
        time.sleep(31-time.time()%30)
    status,headers,html=fresh.page(fresh.submit(html,{'otp':totp(mfa_secret)}))
    returned=urllib.parse.parse_qs(urllib.parse.urlsplit(headers.get('Location','')).query)
    require(status in (302,303) and returned.get('state')==[state] and bool(returned.get('code')),'valid MFA challenge completes')
    print('DISPOSABLE_THEME_LOGIN_ERRORS_PASSWORD_CHANGE_MFA_ENROLLMENT_CHALLENGE_PKCE_REFRESH_LOGOUT_PASSED')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=18082)
    parser.add_argument('--keep-preview',action='store_true',help='Leave only the labelled disposable container for visual review; stop it explicitly afterward')
    args=parser.parse_args()
    require(1024<=args.port<=65535,'unprivileged fixture port')
    validate_bundle()
    origin='http://127.0.0.1:'+str(args.port)
    name='labsphere-theme-test-'+secrets.token_hex(5)
    password=secrets.token_urlsafe(24)
    realm={'realm':'labsphere-theme-fixture','enabled':True,'loginTheme':'labsphere','sslRequired':'none',
           'internationalizationEnabled':True,'defaultLocale':'fr','supportedLocales':['fr','en'],
           'registrationAllowed':False,'resetPasswordAllowed':False,
           'users':[{'username':'theme-fixture','enabled':True,'emailVerified':True,
                     'firstName':'Theme','lastName':'Fixture','email':'theme-fixture@labsphere-dev.invalid',
                     'requiredActions':['UPDATE_PASSWORD','CONFIGURE_TOTP'],
                     'credentials':[{'type':'password','value':password,'temporary':True}]}],
           'clients':[{'clientId':'theme-fixture','publicClient':True,'standardFlowEnabled':True,
                       'directAccessGrantsEnabled':False,'redirectUris':[origin+'/fixture-callback'],
                       'attributes':{'pkce.code.challenge.method':'S256','post.logout.redirect.uris':origin+'/fixture-callback'}}]}
    started=False
    keep=False
    with tempfile.TemporaryDirectory(prefix='labsphere-theme-fixture-') as directory:
        fixture=Path(directory)/'realm.json'
        fixture.write_text(json.dumps(realm),encoding='utf-8')
        fixture.chmod(0o644) # Host parent stays private; container UID1000 reads this explicit bind only.
        try:
            command=['docker','run','--detach','--rm','--name',name,'--label','labsphere.theme-test=true',
              '--memory','1g','--cpus','1','--cap-drop','ALL','--security-opt','no-new-privileges:true',
              '--log-driver','none','--publish','127.0.0.1:'+str(args.port)+':8080',
              '--tmpfs','/opt/keycloak/data:uid=1000,gid=0,mode=0750,size=256m',
              '--mount','type=bind,src='+str(SOURCE.resolve())+',dst=/opt/keycloak/themes/labsphere,readonly',
              '--mount','type=bind,src='+str(fixture.resolve())+',dst=/opt/keycloak/data/import/realm.json,readonly',
              '--env','JAVA_OPTS_KC_HEAP=-Xms128m -Xmx512m',IMAGE,'start-dev','--import-realm','--hostname',origin]
            result=subprocess.run(command,capture_output=True,timeout=180)
            require(result.returncode==0,'start pinned disposable container')
            started=True
            deadline=time.monotonic()+240
            while time.monotonic()<deadline:
                try:
                    status,_,_=Browser(origin).request(origin+'/realms/labsphere-theme-fixture/.well-known/openid-configuration')
                    if status==200:
                        break
                except (urllib.error.URLError,TimeoutError,ConnectionError):
                    pass
                time.sleep(2)
            else:
                raise ThemeFailure('Disposable theme startup timed out; no application secrets involved')
            keep=args.keep_preview
            if keep:
                print('PRIVATE_LOOPBACK_PREVIEW='+origin+'; container='+name)
            test(origin,password)
        finally:
            if started and not keep:
                subprocess.run(['docker','stop','--timeout','10',name],check=True,capture_output=True,timeout=30)
                print('DISPOSABLE_THEME_CONTAINER_REMOVED')

if __name__=='__main__':
    try:
        main()
    except (RuntimeError,OSError,ValueError,KeyError,subprocess.SubprocessError) as error:
        print(str(error) if isinstance(error,ThemeFailure) else 'THEME_ACCEPTANCE_FAILED; no credentials/responses printed',file=sys.stderr)
        sys.exit(1)
