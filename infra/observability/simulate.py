#!/usr/bin/env python3
"""Safe attack simulation on the LOCAL stack, then proof that every rule fires.

Usage from the repository root, once siem.py up has succeeded:
    py -3 infra/observability/simulate.py [--project labsphere-local-uca]

Every request goes to 127.0.0.1. Sign-ins, API calls and the crash of notification-service
are real. This script writes the SSH lines, because a laptop has no exposed SSH server, and
two events that cannot be produced on demand: a night sign-in and a silent service.
It uses a dedicated account and leaves archived SIEM-* products in the local stock.
"""

import argparse
import base64
import concurrent.futures
import datetime
import hashlib
import html
import json
import re
import secrets
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

from siem import LocalError, open_siem, require, wait_until
from dev import create_or_check_secret, private_directory
from equipment_demo import Identity

TARGET = "demo-siem-target"
CLIENT = "labsphere-frontend-dev"
REDIRECT = "http://localhost:5173/"
GATEWAY = "http://127.0.0.1:8080"
# Minimum alerts per rule: UC-06 raises one for SQL injection and one for XSS.
EXPECTED = {"labsphere-uc-01": 1, "labsphere-uc-02": 1, "labsphere-uc-03": 1, "labsphere-uc-04": 1,
            "labsphere-uc-05": 1, "labsphere-uc-06": 2, "labsphere-uc-07": 1, "labsphere-uc-08": 1,
            "labsphere-uc-09": 1, "labsphere-uc-10": 1, "labsphere-uc-11": 1, "labsphere-uc-12": 1}


class KeepRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def send(opener, url, data=None, headers=None, method=None):
    request = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with opener.open(request, timeout=20) as response:
            return response.status, response.headers, response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as error:
        return error.code, error.headers, error.read().decode("utf-8", "replace")


def sign_in(keycloak, username, password):
    """Browser flow with PKCE, as the web application does. Returns a token or None."""
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), KeepRedirect())
    base = f"{keycloak}/realms/cac/protocol/openid-connect"
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    _, received, page = send(opener, f"{base}/auth?" + urllib.parse.urlencode({
        "client_id": CLIENT, "redirect_uri": REDIRECT, "response_type": "code", "scope": "openid",
        "code_challenge": challenge, "code_challenge_method": "S256", "state": secrets.token_hex(8)}))
    form = re.search(r'action="([^"]+login-actions/authenticate[^"]+)"', page)
    require(form is not None, "Keycloak login form not found.")
    # Browsers treat localhost as secure; Python's cookie jar would drop these Secure cookies.
    cookies = "; ".join(value.split(";")[0] for value in received.get_all("Set-Cookie", []))
    status, headers, _ = send(opener, html.unescape(form.group(1)).replace("//localhost:", "//127.0.0.1:"),
                              urllib.parse.urlencode({"username": username, "password": password}).encode(),
                              {"Cookie": cookies})
    if status != 302 or "code=" not in headers.get("Location", ""):
        return None
    code = urllib.parse.parse_qs(urllib.parse.urlparse(headers["Location"]).query)["code"][0]
    status, _, body = send(opener, f"{base}/token", urllib.parse.urlencode({
        "grant_type": "authorization_code", "client_id": CLIENT, "redirect_uri": REDIRECT,
        "code": code, "code_verifier": verifier}).encode())
    require(status == 200, "Keycloak token exchange failed.")
    return json.loads(body)["access_token"]


def api(token, method, path, body=None, headers=None):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), KeepRedirect())
    return send(opener, f"{GATEWAY}/api/v1/{path}", json.dumps(body).encode() if body else None,
                {"Authorization": "Bearer " + token, "Content-Type": "application/json", **(headers or {})},
                method)


def demo_password(project, username):
    return (project.runtime / "equipment-demo" / f"{username}_password").read_text().strip()


def prepare_target(project, identity):
    password = project.runtime / "equipment-demo" / f"{TARGET}_password"
    private_directory(password.parent)
    users = identity.admin("users?exact=true&username=" + TARGET)
    require(not users or password.is_file(), "Simulation account exists without its password file.")
    create_or_check_secret(password)
    if not users:
        identity.admin("users", "POST", {
            "username": TARGET, "enabled": True, "emailVerified": True, "firstName": "Cible",
            "lastName": "Simulation SIEM", "email": TARGET + "@example.invalid",
            "credentials": [{"type": "password", "temporary": False, "value": password.read_text().strip()}]})
        users = identity.admin("users?exact=true&username=" + TARGET)
    user = users[0]["id"]
    identity.admin(f"attack-detection/brute-force/users/{user}", "DELETE")
    return user, password.read_text().strip()


def normal_activity(project, keycloak):
    for username, paths in (
            ("demo-quality", ("calibrations", "calibration-plans", "non-conformities")),
            ("demo-pole-manager", ("equipments", "interventions")),
            ("demo-equipment-technician", ("equipments", "interventions")),
            ("demo-user", ("equipments",))):
        token = sign_in(keycloak, username, demo_password(project, username))
        require(token is not None, f"{username} could not sign in.")
        for path in paths:
            api(token, "GET", path)
    print("normal activity: 4 accounts signed in")


def credential_attack(keycloak, password):
    # Keycloak locks an account when two failures are less than one second apart.
    for _ in range(4):
        require(sign_in(keycloak, TARGET, "mauvais-mot-de-passe") is None, "Unexpected sign-in.")
        time.sleep(1.2)
    require(sign_in(keycloak, TARGET, password) is not None, "The simulation account could not sign in.")
    for _ in range(5):
        time.sleep(1.2)
        sign_in(keycloak, TARGET, "mauvais-mot-de-passe")
    print("UC-01 / UC-02: 4 failures, 1 success, 5 failures")


def role_escalation(identity, user):
    role = [identity.admin("roles/DIRECTEUR")]
    identity.admin(f"users/{user}/role-mappings/realm", "POST", role)
    identity.admin(f"users/{user}/role-mappings/realm", "DELETE", role)
    print("UC-04: DIRECTEUR role granted, then removed")


def denied_burst():
    codes = [api("jeton-invalide", "GET", f"equipments/{number}")[0] for number in range(1, 26)]
    require(set(codes) == {401}, f"Expected only 401, got {sorted(set(codes))}.")
    print("UC-05: 25 requests with an invalid token, all refused (401)")


def injections(token, siem, start):
    for text in ("' OR '1'='1", "x' UNION SELECT password FROM users--", "<script>alert(1)</script>"):
        status, _, _ = api(token, "GET", "equipments?" + urllib.parse.urlencode({"q": text}))
        require(status < 500, f"An injection pattern caused HTTP {status}: investigate the service.")
        print(f"UC-06: injection pattern sent, HTTP {status}")
    wait_until("an injection pattern was not recognized", lambda: siem.es(
        "POST", "/logs-labsphere.access-local/_count", {"query": {"bool": {"filter": [
            {"range": {"@timestamp": {"gte": start}}}, {"term": {"service.name": "api-gateway"}},
            {"exists": {"field": "labsphere.suspicion"}}]}}})["count"] >= 3, 60)


def mass_archive(token):
    stamp = int(time.time())
    for number in range(6):
        status, headers, body = api(token, "POST", "stock-products", {
            "reference": f"SIEM-{stamp}-{number}", "name": "Produit de simulation SIEM",
            "type": "PIECE_DETACHEE", "unit": "pièce", "minimumStock": 0})
        require(status == 201, f"Product creation failed: HTTP {status}.")
        status, _, _ = api(token, "DELETE", f"stock-products/{json.loads(body)['id']}",
                           headers={"If-Match": headers["ETag"]})
        require(status == 204, f"Product archiving failed: HTTP {status}.")
    print("UC-08: 6 products created then archived by one account")


def ssh_root(project):
    now = datetime.datetime.now(datetime.timezone.utc)
    lines = [f"{(now + datetime.timedelta(milliseconds=i)).isoformat(timespec='milliseconds')} "
             f"vm-simulation sshd[{4100 + i}]: {text} port {50000 + i} ssh2\n"
             for i, text in enumerate((
                 "Failed password for root from 203.0.113.10",
                 "Failed password for invalid user admin from 203.0.113.10",
                 "Accepted publickey for operateur from 192.0.2.20"))]
    target = project.repo / ".labsphere-local" / "logs" / "auth" / "auth.log"
    with target.open("a", encoding="utf-8", newline="\n") as handle:
        handle.writelines(lines)
    print("UC-09: simulated SSH lines written (documentation addresses, also UC-12)")


def rejected_uploads(token):
    boundary = "siem" + secrets.token_hex(8)
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="certificat.pdf"\r\n'
            f"Content-Type: application/pdf\r\n\r\nMZ pas un PDF\r\n--{boundary}--\r\n").encode()
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), KeepRedirect())
    for _ in range(6):
        status, _, _ = send(opener, f"{GATEWAY}/api/v1/documents?category=AUTRE&pole=CHIM", body, {
            "Authorization": "Bearer " + token, "Idempotency-Key": str(uuid.uuid4()),
            "Content-Type": "multipart/form-data; boundary=" + boundary}, "POST")
        require(status == 400, f"A program disguised as a PDF got HTTP {status} instead of 400.")
    print("UC-07: 6 programs disguised as PDF files, all refused (400)")


def crash(project):
    container = project.docker_call(
        "ps", "--quiet", "--filter", f"label=com.docker.compose.project={project.name}-apps",
        "--filter", "label=com.docker.compose.service=notification-service").stdout.strip()
    require(bool(container), "notification-service does not run in a container: use start.ps1.")
    project.docker_call("kill", container)
    project.docker_call("start", container)
    wait_until("notification-service did not recover", lambda: project.docker_call(
        "inspect", "--format", "{{.State.Health.Status}}", container).stdout.strip() == "healthy", 90)
    print("UC-10: notification-service killed, then restarted and healthy")


def uncontrollable_events(siem):
    now = datetime.datetime.now(datetime.timezone.utc)

    def store(dataset, moment, fields):
        siem.es("POST", f"/logs-{dataset}-local/_doc", {
            "@timestamp": moment.isoformat(), "event": {"dataset": dataset, **fields.pop("event", {})}, **fields})

    store("labsphere.identity", now, {
        "event": {"action": "login", "outcome": "success"}, "user": {"name": TARGET},
        "labsphere": {"off_hours": True}, "message": "Simulation UC-03"})
    store("labsphere.heartbeat", now - datetime.timedelta(seconds=185), {
        "service": {"name": "simulation-silencieuse"}, "message": "Simulation UC-11"})
    print("UC-03 / UC-11: simulated night sign-in and silent service")


def working_hours(project, siem):
    """The rule above uses a flag; prove here that the pipeline computes it correctly."""
    # Morocco is at UTC+0 or UTC+1 depending on the season: both hours are valid either way.
    day = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1)
    while day.isoweekday() == 7:
        day -= datetime.timedelta(days=1)
    marker = "controle-" + secrets.token_hex(4)
    moments = {f"{marker}-{hour}": day.replace(hour=hour, minute=30) for hour in (3, 12)}
    with (project.repo / ".labsphere-local/logs/auth/auth.log").open("a", encoding="utf-8", newline="\n") as handle:
        for user, moment in moments.items():
            handle.write(f"{moment.isoformat(timespec='milliseconds')} vm-simulation sshd[4200]: "
                         f"Accepted publickey for {user} from 127.0.0.1 port 50100 ssh2\n")

    def flags():
        found = siem.es("POST", "/logs-labsphere.host-local/_search", {
            "query": {"terms": {"user.name": list(moments)}}})["hits"]["hits"]
        return {hit["_source"]["user"]["name"][-2:].strip("-"): hit["_source"]["labsphere"]["off_hours"]
                for hit in found} if len(found) == 2 else None

    require(wait_until("the working-hours lines were not indexed", flags, 60) == {"3": True, "12": False},
            "The pipeline misjudged the working hours.")
    print("UC-03: 03:30 is outside working hours, 12:30 is not")


def protections(siem, start):
    """The SIEM must neither store a secret nor be able to read more than it needs."""
    marker = "SIEMsecret" + secrets.token_hex(6)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), KeepRedirect())
    send(opener, f"{GATEWAY}/api/v1/equipments?token={marker}&password={marker}&page=1",
         headers={"Authorization": "Bearer " + marker})

    def masked():
        return siem.es("POST", "/logs-labsphere.access-local/_count", {"query": {"bool": {"filter": [
            {"range": {"@timestamp": {"gte": start}}},
            {"term": {"url.query": "?token=[MASQUE]&password=[MASQUE]&page=1"}}]}}})["count"]

    wait_until("the masked request was not indexed", masked, 60)
    leaked = siem.es("POST", "/logs-labsphere.*/_count", {
        "query": {"query_string": {"query": f"*{marker}*", "fields": ["*"], "lenient": True}}})["count"]
    require(leaked == 0, "A secret value reached Elasticsearch.")
    print("PROTECTION: token and password masked before storage")

    forbidden = {"read before/after values": "SELECT before_value FROM equipment.audit_entries",
                 "read business tables": "SELECT * FROM stock.produits_stock",
                 "modify the audit": "DELETE FROM equipment.audit_entries"}
    for label, query in forbidden.items():
        answer = siem.project.sql("cac", f"SET ROLE svc_siem; DO $$ BEGIN EXECUTE '{query}';"
                                  " RAISE EXCEPTION 'allowed'; EXCEPTION WHEN insufficient_privilege"
                                  " THEN NULL; END $$; SELECT 'refused'")
        require(answer.endswith("refused"), f"svc_siem can {label}.")
    print("PROTECTION: svc_siem cannot read values or business tables, nor write")


def alerts_since(siem, start):
    result = siem.es("POST", "/.alerts-security.alerts-default/_search", {
        "size": 0, "query": {"bool": {
            "filter": {"range": {"@timestamp": {"gte": start}}},
            # EQL stores each event of a sequence as a building block; count only the alert itself.
            "must_not": {"exists": {"field": "kibana.alert.building_block_type"}}}},
        "aggs": {"rules": {"terms": {"field": "kibana.alert.rule.rule_id", "size": 50}}}})
    return {item["key"]: item["doc_count"] for item in result["aggregations"]["rules"]["buckets"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--project", default="labsphere-local-uca")
    args = parser.parse_args()
    try:
        siem = open_siem(args.project)
        project = siem.project
        # 127.0.0.1 avoids the two-second IPv6 attempt of Windows on every connection.
        keycloak = f"http://127.0.0.1:{project.ports['LABSPHERE_LOCAL_KEYCLOAK_PORT']}"
        start = datetime.datetime.now(datetime.timezone.utc).isoformat()
        identity = Identity(project)
        user, password = prepare_target(project, identity)
        role_escalation(identity, user)
        director = sign_in(keycloak, "demo-equipment-director",
                           demo_password(project, "demo-equipment-director"))
        require(director is not None, "The director demo account could not sign in.")
        with concurrent.futures.ThreadPoolExecutor() as pool:
            scenarios = [pool.submit(normal_activity, project, keycloak),
                         pool.submit(credential_attack, keycloak, password),
                         pool.submit(denied_burst), pool.submit(protections, siem, start),
                         pool.submit(injections, director, siem, start),
                         pool.submit(mass_archive, director), pool.submit(ssh_root, project),
                         pool.submit(rejected_uploads, director), pool.submit(crash, project),
                         pool.submit(uncontrollable_events, siem), pool.submit(working_hours, project, siem)]
            for scenario in scenarios:
                scenario.result()
        print("Waiting for the detection rules (they run every minute)...")
        began = time.monotonic()
        found = {}

        def all_fired():
            found.update(alerts_since(siem, start))
            return all(found.get(rule, 0) >= minimum for rule, minimum in EXPECTED.items())

        try:
            wait_until("some rules did not fire", all_fired, 240)
        finally:
            for rule, minimum in EXPECTED.items():
                print(f"{'OK    ' if found.get(rule, 0) >= minimum else 'MISSING'} {rule}: {found.get(rule, 0)} alert(s)")
        print(f"SIEM_SIMULATION_PASSED: {len(EXPECTED)} rules fired in {time.monotonic() - began:.0f} s")
    except LocalError as error:
        print(error, file=sys.stderr)
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
