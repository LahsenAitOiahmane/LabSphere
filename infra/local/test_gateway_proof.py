import io
import unittest
from datetime import date

import gateway_proof as proof
from dev import LocalError

MAPPERS = [{"id": "x", "name": "labsphere-api-audience", "protocolMapper": "oidc-audience-mapper"}]


class FakeIdentity:
    def __init__(self, existing):
        self.existing = existing
        self.created = None

    def admin(self, path, method="GET", data=None):
        if method == "POST":
            self.created = data
            return None
        return self.existing


class FakeGateway:
    """Answers like the real stack for the director, the technician and anonymous calls."""

    def __init__(self):
        self.calls = []

    def call(self, method, path, token=None, body=None, headers=None):
        self.calls.append((method, path, token, headers))
        if token is None or token.endswith("AAAA"):
            return 401, None
        if path.endswith("/delete"):
            return 404, None
        if token == "tech" and method == "POST":
            return 403, None
        if method == "GET" and path.startswith("/api/v1/equipment-status/"):
            return 200, {"light": "ORANGE"}
        if path.endswith("/receipts"):
            return 200, {"product": {"currentStock": 3.0}}
        if method == "POST":
            return 201, {"id": 7}
        return 200, []


class GatewayProofTest(unittest.TestCase):
    def test_proof_client_allows_only_the_password_grant_and_copies_mappers(self):
        client = proof.proof_client_definition(MAPPERS)
        self.assertTrue(client["publicClient"])
        self.assertTrue(client["directAccessGrantsEnabled"])
        self.assertFalse(client["standardFlowEnabled"])
        self.assertFalse(client["serviceAccountsEnabled"])
        self.assertEqual(client["attributes"], {proof.OWNER_ATTRIBUTE: "true"})
        self.assertNotIn("id", client["protocolMappers"][0])

    def test_never_takes_over_a_client_it_does_not_own(self):
        realm = {"clients": [{"protocolMappers": MAPPERS}]}
        foreign = FakeIdentity([{"clientId": proof.PROOF_CLIENT, "attributes": {}}])
        with self.assertRaises(LocalError):
            proof.ensure_proof_client(foreign, realm)
        owned = FakeIdentity([{"attributes": {proof.OWNER_ATTRIBUTE: "true"}}])
        proof.ensure_proof_client(owned, realm)
        self.assertIsNone(owned.created)
        fresh = FakeIdentity([])
        proof.ensure_proof_client(fresh, realm)
        self.assertEqual(fresh.created["clientId"], proof.PROOF_CLIENT)

    def test_scenario_passes_against_a_conforming_stack_and_hides_tokens(self):
        gateway, report = FakeGateway(), proof.Report()
        proof.scenario(gateway, "director-token", "tech", report, date(2026, 11, 8))
        self.assertTrue(report.passed())
        out = io.StringIO()
        report.print(out)
        self.assertNotIn("director-token", out.getvalue())
        commands = [c for c in gateway.calls if c[0] == "POST" and "equipment-references" not in c[1]]
        keyed = {c[1] for c in commands if c[3] and "Idempotency-Key" in c[3]}
        self.assertIn("/api/v1/interventions", keyed)
        self.assertIn("/api/v1/equipments", keyed)

    def test_any_unexpected_status_fails_the_proof(self):
        class Broken(FakeGateway):
            def call(self, method, path, token=None, body=None, headers=None):
                status, value = super().call(method, path, token, body, headers)
                return (502, None) if path == "/api/v1/interventions" and method == "POST" else (status, value)

        report = proof.Report()
        proof.scenario(Broken(), "director-token", "tech", report, date(2026, 11, 8))
        self.assertFalse(report.passed())
        self.assertFalse(proof.Report().passed())


if __name__ == "__main__":
    unittest.main()
