#!/usr/bin/env python3
"""Laptop-only proof that authenticated calls work through the gateway to each domain service.

Prerequisites (see docs/domain-services-deployment.md §6): `dev.py up`, `equipment_demo.py`,
and the gateway plus equipment, maintenance, calibration and stock services running locally.

It never prints tokens or passwords. It uses a dedicated, helper-owned local client allowing the
password grant for the synthetic demo accounts only; the browser client stays PKCE-only and this
script never targets Azure. It creates synthetic records whose names start with "Gateway proof".
"""

import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import date

from dev import LocalError, NoRedirect, Project, require
from equipment_demo import Identity

PROOF_CLIENT = "labsphere-local-proof"
OWNER_ATTRIBUTE = "labsphere.local.proof"
GATEWAY = "http://localhost:8080"


def proof_client_definition(mappers):
    """Public client, password grant only, same audience/pole mappers as the browser client."""
    return {
        "clientId": PROOF_CLIENT,
        "name": "LabSphere local gateway proof (laptop only)",
        "enabled": True,
        "publicClient": True,
        "standardFlowEnabled": False,
        "implicitFlowEnabled": False,
        "serviceAccountsEnabled": False,
        "directAccessGrantsEnabled": True,
        "attributes": {OWNER_ATTRIBUTE: "true"},
        "protocolMappers": [{k: v for k, v in m.items() if k != "id"} for m in mappers],
    }


def ensure_proof_client(identity, realm_definition):
    mappers = realm_definition["clients"][0]["protocolMappers"]
    existing = identity.admin("clients?clientId=" + PROOF_CLIENT)
    if existing:
        require(len(existing) == 1
                and existing[0].get("attributes", {}).get(OWNER_ATTRIBUTE) == "true",
                "A client with the proof name exists but is not owned by this helper; refusing.")
        return
    identity.admin("clients", "POST", proof_client_definition(mappers))


class Gateway:
    def __init__(self, base=GATEWAY):
        self.base = base
        self.opener = urllib.request.build_opener(NoRedirect())

    def call(self, method, path, token=None, body=None, headers=None):
        data = json.dumps(body).encode() if body is not None else None
        request_headers = {"Accept": "application/json"}
        if data is not None:
            request_headers["Content-Type"] = "application/json"
        if token:
            request_headers["Authorization"] = "Bearer " + token
        request_headers.update(headers or {})
        request = urllib.request.Request(self.base + path, data=data, headers=request_headers,
                                         method=method)
        try:
            with self.opener.open(request, timeout=20) as response:
                raw = response.read()
                return response.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            return error.code, None
        except urllib.error.URLError:
            raise LocalError(f"Gateway not reachable at {self.base}; start it first.") from None


def user_token(keycloak_base, username, password):
    form = urllib.parse.urlencode({"grant_type": "password", "client_id": PROOF_CLIENT,
                                   "username": username, "password": password}).encode()
    request = urllib.request.Request(keycloak_base + "/realms/cac/protocol/openid-connect/token",
                                     data=form, method="POST",
                                     headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return json.loads(response.read())["access_token"]
    except urllib.error.HTTPError as error:
        raise LocalError(f"Token request failed (HTTP {error.code}); no credentials printed.") from None


class Report:
    def __init__(self):
        self.rows = []

    def check(self, label, expected, actual):
        ok = actual in expected
        self.rows.append((label, "/".join(map(str, expected)), actual, "OK" if ok else "FAIL"))
        return ok

    def print(self, out=sys.stdout):
        width = max(len(row[0]) for row in self.rows)
        for label, expected, actual, verdict in self.rows:
            print(f"{label.ljust(width)}  expected {expected:<8} got {actual:<4} {verdict}", file=out)

    def passed(self):
        return bool(self.rows) and all(row[3] == "OK" for row in self.rows)


def scenario(gateway, director, technician, report, today=None):
    """Each call goes browserless through the gateway; services re-validate the same token."""
    today = (today or date.today()).isoformat()
    tag = uuid.uuid4().hex[:6].upper()
    key = lambda: {"Idempotency-Key": str(uuid.uuid4())}  # noqa: E731
    status, _ = gateway.call("GET", "/api/v1/interventions")
    report.check("no token -> rejected by gateway", (401,), status)
    status, _ = gateway.call("GET", "/api/v1/interventions", director[:-4] + "AAAA")
    report.check("tampered token -> rejected", (401,), status)

    for catalog, code in (("poles", "PROOF"), ("types", "PRF")):
        status, _ = gateway.call("POST", f"/api/v1/equipment-references/{catalog}", director,
                                 {"code": code, "name": "Gateway proof"})
        report.check(f"equipment {catalog} reference", (201, 409), status)
    status, equipment = gateway.call("POST", "/api/v1/equipments", director, {
        "name": "Gateway proof " + tag, "pole": "PROOF", "type": "PRF", "status": "FONCTIONNEL"},
        key())
    report.check("equipment created", (201,), status)
    equipment_id = equipment["id"] if equipment else 0

    status, intervention = gateway.call("POST", "/api/v1/interventions", director, {
        "equipmentId": equipment_id, "type": "CORRECTIVE", "description": "Gateway proof " + tag},
        key())
    report.check("maintenance: declare (gateway->maintenance->equipment)", (201,), status)
    if intervention:
        status, _ = gateway.call("GET", f"/api/v1/interventions/{intervention['id']}/history",
                                 director)
        report.check("maintenance: history", (200,), status)

    status, plan = gateway.call("POST", "/api/v1/calibration-plans", director, {
        "equipmentId": equipment_id, "calibrationType": "PRF", "parameter": "Gateway proof",
        "tolerance": "0.5", "periodicityDays": 365, "nextDueDate": today})
    report.check("calibration: plan created", (201,), status)
    status, light = gateway.call("GET", f"/api/v1/equipment-status/{equipment_id}", director)
    report.check("calibration: traffic light", (200,), status)
    report.check("calibration: due today -> ORANGE", ("ORANGE",), (light or {}).get("light"))

    status, product = gateway.call("POST", "/api/v1/stock-products", director, {
        "reference": "PROOF-" + tag, "name": "Gateway proof", "type": "CONSOMMABLE",
        "minimumStock": "1"})
    report.check("stock: product created", (201,), status)
    product_id = product["id"] if product else 0
    status, moved = gateway.call("POST", f"/api/v1/stock-products/{product_id}/receipts", director,
                                 {"lotNumber": "L-" + tag, "quantity": "3", "receivedOn": today},
                                 key())
    report.check("stock: receipt", (200,), status)
    report.check("stock: balance 3", (3, 3.0), ((moved or {}).get("product") or {}).get("currentStock"))
    status, _ = gateway.call("POST", "/api/v1/stock-products", technician, {
        "reference": "DENIED-" + tag, "name": "x", "type": "CONSOMMABLE"})
    report.check("stock: technician cannot edit catalogue", (403,), status)
    status, _ = gateway.call("GET", "/api/v1/stock-products/1/delete", director)
    report.check("unknown route not relayed", (404,), status)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--project", default="labsphere-local", help="isolated local project name")
    project = Project(parser.parse_args().project)
    project.check_marker()
    identity = Identity(project)
    realm = json.loads((project.repo / "infra/compose/keycloak/cac-realm.json").read_text())
    ensure_proof_client(identity, realm)
    demo = project.runtime / "equipment-demo"
    require((demo / "demo-equipment-director_password").is_file(),
            "Run infra/local/equipment_demo.py first (synthetic demo accounts).")
    tokens = {name: user_token(identity.base, name, (demo / (name + "_password")).read_text().strip())
              for name in ("demo-equipment-director", "demo-equipment-technician")}
    report = Report()
    scenario(Gateway(), tokens["demo-equipment-director"], tokens["demo-equipment-technician"], report)
    report.print()
    if not report.passed():
        raise LocalError("GATEWAY_PROOF_FAILED")
    print("GATEWAY_PROOF_PASSED")


if __name__ == "__main__":
    try:
        main()
    except (LocalError, OSError, ValueError, KeyError) as error:
        print(str(error) if isinstance(error, LocalError) else "Gateway proof failed; inspect local setup.")
        raise SystemExit(1) from None
