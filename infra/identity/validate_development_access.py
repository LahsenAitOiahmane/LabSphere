"""Public HTTPS OIDC/PKCE and API acceptance; credentials/tokens stay in memory."""
import base64
from html.parser import HTMLParser
import hashlib
import http.cookiejar
import json
import secrets
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

from configure_identity import NoRedirect, ORIGIN, SetupError

CLIENT='labsphere-frontend-azure'
ISSUER=ORIGIN+'/auth/realms/cac'
ROLES={'DIRECTEUR','QUALITE','RESPONSABLE_POLE','TECHNICIEN','UTILISATEUR'}


class LoginForm(HTMLParser):
    def __init__(self):
        super().__init__()
        self.action=None
    def handle_starttag(self,tag,attrs):
        values=dict(attrs)
        if tag=='form' and values.get('id')=='kc-form-login':
            self.action=values.get('action')


def claims(token):
    part=token.split('.')[1]
    return json.loads(base64.urlsafe_b64decode(part+'='*(-len(part)%4)))


def demand(condition, step):
    if not condition:
        raise SetupError('Public acceptance failed at '+step+'; no response/credential printed')


class PublicSession:
    def __init__(self,username,details):
        self.username=username
        self.details=details
        self.opener=urllib.request.build_opener(NoRedirect(),urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.tokens={}

    def send(self,url,method='GET',data=None,headers=None):
        parsed=urllib.parse.urlsplit(url)
        demand(parsed.scheme=='https' and parsed.netloc==urllib.parse.urlsplit(ORIGIN).netloc,'same-origin HTTPS boundary')
        request=urllib.request.Request(url,data=data,headers=headers or {},method=method)
        try:
            with self.opener.open(request,timeout=20) as response:
                return response.status,response.headers,response.read(2*1024*1024)
        except urllib.error.HTTPError as error:
            return error.code,error.headers,error.read(2*1024*1024)

    def token(self,form):
        status,headers,body=self.send(ISSUER+'/protocol/openid-connect/token','POST',urllib.parse.urlencode(form).encode(),
            {'Content-Type':'application/x-www-form-urlencoded','Origin':ORIGIN})
        return status,headers,json.loads(body)

    def login(self):
        verifier=secrets.token_urlsafe(48)
        challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
        state=secrets.token_urlsafe(24)
        callback=ORIGIN+'/?module=equipment'
        query=urllib.parse.urlencode({'client_id':CLIENT,'response_type':'code','scope':'openid',
            'redirect_uri':callback,'code_challenge':challenge,'code_challenge_method':'S256','state':state})
        status,_,body=self.send(ISSUER+'/protocol/openid-connect/auth?'+query)
        demand(status==200,'login form '+self.username)
        form=LoginForm()
        form.feed(body.decode())
        demand(bool(form.action),'login form action '+self.username)
        status,headers,_=self.send(form.action,'POST',urllib.parse.urlencode({
            'username':self.username,'password':self.details['password'],'credentialId':''}).encode(),
            {'Content-Type':'application/x-www-form-urlencoded','Origin':ORIGIN})
        demand(status in (302,303),'credential verification '+self.username)
        target=urllib.parse.urlsplit(headers.get('Location',''))
        demand(target.scheme=='https' and target.netloc==urllib.parse.urlsplit(ORIGIN).netloc,'OIDC callback origin')
        returned=urllib.parse.parse_qs(target.query)
        demand(returned.get('state')==[state] and bool(returned.get('code')),'OIDC callback state/code')
        status,headers,tokens=self.token({'grant_type':'authorization_code','client_id':CLIENT,
            'code':returned['code'][0],'redirect_uri':callback,'code_verifier':verifier})
        demand(status==200 and headers.get('Access-Control-Allow-Origin')==ORIGIN,'PKCE exchange/CORS '+self.username)
        self.tokens=tokens
        self.verify_claims()
        print('PUBLIC_PKCE_LOGIN_PASSED='+self.username)

    def verify_claims(self):
        data=claims(self.tokens['access_token'])
        audience=data.get('aud',[])
        audience=[audience] if isinstance(audience,str) else audience
        demand(data.get('iss')==ISSUER and 'labsphere-api' in audience,'public issuer/audience '+self.username)
        actual=set(data.get('realm_access',{}).get('roles',[])) & ROLES
        demand(actual=={self.details['role']},'business role '+self.username)
        demand(data.get('pole_codes',[])==self.details['poles'],'pole grants '+self.username)

    def api(self,path,expected=200,method='GET',body=None,headers=None):
        # Stay below the existing public API rate limit; never disable it for QA.
        time.sleep(0.13)
        request_headers={'Authorization':'Bearer '+self.tokens['access_token'],'Origin':ORIGIN}
        request_headers.update(headers or {})
        payload=None
        if body is not None:
            payload=json.dumps(body).encode()
            request_headers['Content-Type']='application/json'
        status,response_headers,data=self.send(ORIGIN+'/api/v1/'+path,method,payload,request_headers)
        demand(status==expected,'API '+method+' '+path.split('?')[0]+' '+self.username+' expected'+str(expected)+' got'+str(status))
        return (json.loads(data) if data else None),response_headers

    def refresh_logout(self):
        status,_,tokens=self.token({'grant_type':'refresh_token','client_id':CLIENT,'refresh_token':self.tokens['refresh_token']})
        demand(status==200,'refresh '+self.username)
        self.tokens=tokens
        self.verify_claims()
        self.api('equipments?q=TESTSCRUM124')
        query=urllib.parse.urlencode({'id_token_hint':tokens['id_token'],'client_id':CLIENT,
            'post_logout_redirect_uri':ORIGIN+'/?module=equipment','state':secrets.token_urlsafe(16)})
        status,headers,_=self.send(ISSUER+'/protocol/openid-connect/logout?'+query)
        demand(status in (302,303) and headers.get('Location','').startswith(ORIGIN+'/?'),'RP logout callback '+self.username)
        status,_,_=self.token({'grant_type':'refresh_token','client_id':CLIENT,'refresh_token':tokens['refresh_token']})
        demand(status in (400,401),'refresh rejected after logout '+self.username)
        self.tokens={}
        print('PUBLIC_REFRESH_AND_LOGOUT_PASSED='+self.username)


def persist(path,value):
    with path.open('w',encoding='utf-8') as target:
        json.dump(value,target,indent=2,sort_keys=True)


def reference(owner,catalog,code,label):
    entries,_=owner.api('equipment-references/'+catalog)
    existing=[entry for entry in entries if entry['code']==code]
    if existing:
        demand(len(existing)==1 and existing[0]['name']==label,'synthetic reference ownership')
        return existing[0]
    value,_=owner.api('equipment-references/'+catalog,201,'POST',{'code':code,'name':label})
    return value


def archive_fixtures(owner,fixtures,path):
    for entry in fixtures.get('equipment',[]):
        item,_=owner.api('equipments/'+str(entry['id']))
        demand(item['name'].startswith(fixtures['label']) and item['type']=='DEVTEST' and item['pole'] in ('DEVTESTA','DEVTESTB'),'fixture archive ownership')
        if item['archived']:
            continue
        for target in ('HORS_SERVICE','REFORME'):
            if item['state']==target or item['state']=='REFORME':
                continue
            body=dict(entry['body'],status=target)
            item,_=owner.api('equipments/'+str(item['id']),200,'PUT',body,{'If-Match':'"'+str(item['version'])+'"'})
        owner.api('equipments/'+str(item['id']),204,'DELETE',headers={'If-Match':'"'+str(item['version'])+'"'})
        entry['archived']=True
        persist(path,fixtures)


def validate(plan,directory):
    sessions={name:PublicSession(name,details) for name,details in plan['users'].items()}
    fixtures_path=directory/'fixtures.json'
    fixtures=json.loads(fixtures_path.read_text()) if fixtures_path.exists() else {
        'story':'SCRUM-124','label':'TESTSCRUM124-'+str(time.time_ns()),'equipment':[]}
    persist(fixtures_path,fixtures)
    owner=sessions['lahsen']
    owner.login()
    if fixtures['equipment']:
        archive_fixtures(owner,fixtures,fixtures_path)
        fixtures_path.rename(directory/('fixtures-previous-'+str(time.time_ns())+'.json'))
        fixtures={'story':'SCRUM-124','label':'TESTSCRUM124-'+str(time.time_ns()),'equipment':[]}
        persist(fixtures_path,fixtures)
    checks=[]
    try:
        reference(owner,'poles','DEVTESTA','TEST SCRUM-124 - development pole A')
        reference(owner,'poles','DEVTESTB','TEST SCRUM-124 - development pole B')
        reference(owner,'types','DEVTEST','TEST SCRUM-124 - validation equipment')
        if not fixtures['equipment']:
            for pole in ('DEVTESTA','DEVTESTB'):
                body={'name':fixtures['label']+' '+pole,'pole':pole,'type':'DEVTEST','status':'FONCTIONNEL',
                      'purchasePrice':1234.5,'location':'Synthetic development access test'}
                key=str(uuid.uuid4())
                item,_=owner.api('equipments',201,'POST',body,{'Idempotency-Key':key})
                fixtures['equipment'].append({'id':item['id'],'body':body,'key':key})
                persist(fixtures_path,fixtures)
                repeated,_=owner.api('equipments',201,'POST',body,{'Idempotency-Key':key})
                demand(repeated['id']==item['id'],'idempotent retry')
                owner.api('equipments',409,'POST',dict(body,name=body['name']+' changed'),{'Idempotency-Key':key})
        demand(len(fixtures['equipment'])==2,'exact synthetic fixture inventory')
        a,b=fixtures['equipment']
        first,headers=owner.api('equipments/'+str(a['id']))
        demand(first['purchasePrice']==1234.5 and headers.get('ETag')=='"'+str(first['version'])+'"','persisted read/ETag')
        checks+=['director create/read persistence','idempotent retry and changed-body conflict']
        for name,actor in sessions.items():
            if name!='lahsen':
                actor.login()
            role=actor.details['role']
            item,_=actor.api('equipments/'+str(a['id']))
            demand((item['purchasePrice'] is None)==(role in ('TECHNICIEN','UTILISATEUR')),'price visibility '+name)
            expected=200 if role in ('DIRECTEUR','QUALITE') else 404
            actor.api('equipments/'+str(b['id']),expected)
            actor.api('equipments?pole=DEVTESTB',200 if role in ('DIRECTEUR','QUALITE') else 403)
            page,_=actor.api('equipments?'+urllib.parse.urlencode({'q':fixtures['label'],'page':1,'size':10}))
            demand({item['id'] for item in page['items']}==({a['id'],b['id']} if role in ('DIRECTEUR','QUALITE') else {a['id']}),'server-scoped search '+name)
            if role not in ('DIRECTEUR','RESPONSABLE_POLE'):
                actor.api('equipments',403,'POST',a['body'],{'Idempotency-Key':str(uuid.uuid4())})
                actor.api('equipments/'+str(a['id']),403,'PUT',a['body'],{'If-Match':'"0"'})
            if role!='DIRECTEUR':
                actor.api('equipments/'+str(a['id']),403,'DELETE',headers={'If-Match':'"0"'})
                actor.api('equipment-references/types',403,'POST',{'code':'DENIEDTEST','name':'Must never be created'})
            checks.append('role/pole/read/write/price restrictions '+name)
        manager=sessions['sultan']
        manager.api('equipments',403,'POST',b['body'],{'Idempotency-Key':str(uuid.uuid4())})
        updated,_=manager.api('equipments/'+str(a['id']),200,'PUT',dict(a['body'],location='Updated by scoped development manager'),{'If-Match':headers['ETag']})
        demand(updated['version']==first['version']+1,'manager update/version')
        owner.api('equipments/'+str(a['id']),409,'PUT',a['body'],{'If-Match':headers['ETag']})
        persisted,_=owner.api('equipments/'+str(a['id']))
        demand(persisted['location']=='Updated by scoped development manager','updated persistence')
        checks+=['manager own-pole update/cross-pole write denied','stale If-Match conflict','updated persisted read']
    finally:
        archive_fixtures(owner,fixtures,fixtures_path)
    archived,_=owner.api('equipments?'+urllib.parse.urlencode({'q':fixtures['label'],'archived':'true'}))
    demand({item['id'] for item in archived['items']}=={entry['id'] for entry in fixtures['equipment']},'archive persistence')
    active,_=owner.api('equipments?'+urllib.parse.urlencode({'q':fixtures['label']}))
    demand(active['total']==0,'no active synthetic equipment after cleanup')
    for name,actor in sessions.items():
        if name!='lahsen':
            actor.api('equipments?archived=true',403)
        actor.refresh_logout()
    checks+=['director archive and restricted archive listing','five public refresh/logout flows']
    ids=','.join(str(int(entry['id'])) for entry in fixtures['equipment'])
    query='SELECT (SELECT count(*) FROM equipment.audit_entries WHERE entity_id IN ('+ids+')),(SELECT count(*) FROM equipment.outbox_events WHERE aggregate_id IN ('+ids+'))'
    result=subprocess.run(['docker','exec','labsphere-dev-postgres-1','psql','-X','-U','postgres','-d','cac','-At','-c',query],capture_output=True,timeout=15)
    demand(result.returncode==0,'private audit/outbox metadata')
    audit,outbox=[int(value) for value in result.stdout.decode().strip().split('|')]
    demand(audit>=6 and outbox>=6,'transactional audit/outbox retained')
    report={'story':'SCRUM-124','status':'passed','transport':'actual public HTTPS origin, normal certificate trust',
            'coverage':'HTTP authorization-code/PKCE and API integration; not interactive browser UI',
            'checks':checks,'roles':{name:{'role':actor.details['role'],'poles':actor.details['poles']} for name,actor in sessions.items()},
            'synthetic_equipment':[{'id':entry['id'],'archived':entry.get('archived',False)} for entry in fixtures['equipment']],
            'audit_entries':audit,'outbox_events':outbox,'secrets_in_report':False}
    persist(directory/'acceptance.json',report)
    print('PUBLIC_FIVE_ROLE_EQUIPMENT_ACCEPTANCE_PASSED')
    return report
