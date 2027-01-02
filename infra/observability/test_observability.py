"""Offline guards for the local SIEM: no Docker, no network, no credentials."""

import json
from pathlib import Path
import re
import unittest

import dashboards
import siem
import simulate

HERE = Path(__file__).resolve().parent


def text(name):
    return (HERE / name).read_text(encoding="utf-8")


class ObservabilityTest(unittest.TestCase):
    def test_ports_are_loopback_only_and_images_are_pinned(self):
        compose = text("compose.yaml")
        ports = re.findall(r'ports: \["([^"]+)"\]', compose)
        self.assertEqual(len(ports), 2)
        self.assertTrue(all(port.startswith("127.0.0.1:") for port in ports))
        for image in re.findall(r"image: (docker\.elastic\.co\S+)", compose) + \
                re.findall(r"^FROM (\S+)", text("logstash/Dockerfile"), re.M):
            self.assertRegex(image, r":9\.5\.9@sha256:[0-9a-f]{64}$")
        self.assertIn("ADD --checksum=sha256:", text("logstash/Dockerfile"))
        self.assertIn('xpack.security.enabled: "true"', compose)
        for refused in ("privileged", "docker.sock", "network_mode", "0.0.0.0"):
            self.assertNotIn(refused, compose)

    def test_no_credential_is_written_in_the_sources(self):
        for path in HERE.rglob("*"):
            if path.suffix in (".yaml", ".yml", ".conf", ".sh", ".json"):
                for value in re.findall(r"(?i)password\"?\s*(?:=>|[:=])\s*(\S+)", path.read_text(encoding="utf-8")):
                    self.assertRegex(value, r"\$|\{file:|\[MASQUE\]", f"{path.name}: {value}")

    def test_database_role_is_read_only_and_never_sees_values(self):
        grants = siem.database_grants("0" * 64)
        self.assertIn("default_transaction_read_only = on", grants)
        self.assertNotRegex(grants, r"(?i)GRANT[^;]*\b(INSERT|UPDATE|DELETE|TRUNCATE|ALL)\b")
        for source in (grants, text("logstash/audit.sql"), text("logstash/pipeline/labsphere.conf")):
            self.assertNotRegex(source, r"before_(value|data)|after_(value|data)|details_json|representation")
        for schema in siem.AUDIT_SCHEMAS:
            self.assertIn(f"FROM {schema}.audit_entries", text("logstash/audit.sql"))

    def test_secrets_are_masked_before_storage(self):
        pipeline = text("logstash/pipeline/labsphere.conf")
        self.assertIn('remove_field => ["[event][original]"]', pipeline)
        self.assertIn("Bearer [MASQUE]", pipeline)
        self.assertIn('"[url][query]", "(?i)(password|passwd|secret|token|code|state|session_state)=', pipeline)
        # Filebeat reads files, which the containerised services do not write.
        self.assertIn("-Project $Project -Java", text("start.ps1"))
        self.assertNotIn("Authorization", text("start.ps1").split("$env:SERVER_TOMCAT_ACCESSLOG_PATTERN")[1])

    def test_rules_are_complete_and_all_simulated(self):
        rules = json.loads(text("rules.json"))
        identifiers = [rule["rule_id"] for rule in rules]
        self.assertEqual(len(identifiers), len(set(identifiers)))
        self.assertEqual(set(identifiers), set(simulate.EXPECTED))
        for rule in rules:
            self.assertTrue(rule["enabled"] and rule["note"] and rule["false_positives"] and rule["threat"])
            self.assertEqual(rule["index"], ["logs-labsphere.*-local"])

    def test_dashboard_references_exist_once(self):
        objects = dashboards.build()
        known = [(item["type"], item["id"]) for item in objects]
        self.assertEqual(len(known), len(set(known)))
        for item in objects:
            for reference in item["references"]:
                self.assertIn((reference["type"], reference["id"]), known)

    def test_retention_is_short(self):
        self.assertEqual(siem.RETENTION, "14d")


if __name__ == "__main__":
    unittest.main()
