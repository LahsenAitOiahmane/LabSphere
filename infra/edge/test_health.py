"""No cloud, Docker daemon or credentials required."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import collect_health as health


class HealthTest(unittest.TestCase):
    def test_states_and_errors_are_sanitized(self):
        for raw, expected in (("true healthy", "up"), ("true unhealthy", "down"),
                              ("false healthy", "down"), ("true starting", "unknown"),
                              ("true none", "unknown"), ("unexpected", "unknown")):
            with self.subTest(raw=raw), patch.object(health.subprocess, "run") as run:
                run.return_value = subprocess.CompletedProcess([], 0, raw, "secret")
                self.assertEqual(health.service_state("fixed"), expected)
                args, kwargs = run.call_args
                self.assertNotIn(".State}}", args[0][3])
                self.assertEqual(kwargs["timeout"], 3)
                self.assertNotIn("shell", kwargs)
        for failure in (OSError("private"), subprocess.TimeoutExpired("docker", 3)):
            with patch.object(health.subprocess, "run", side_effect=failure):
                self.assertEqual(health.service_state("fixed"), "unknown")
        with patch.object(health.subprocess, "run") as run:
            run.return_value = subprocess.CompletedProcess([], 1, "secret", "secret")
            self.assertEqual(health.service_state("fixed"), "unknown")

    def test_fixed_allowlist_and_atomic_public_document(self):
        with patch.object(health, "service_state", return_value="up") as probe:
            data = health.snapshot()
        self.assertEqual(probe.call_count, 12)
        self.assertEqual(set(data), {"checkedAt", "services"})
        self.assertEqual(len(set(s["id"] for s in data["services"])), 12)
        for entry in data["services"]:
            self.assertEqual(set(entry), {"id", "status"})
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            health.publish(data, directory)
            self.assertEqual(json.loads((directory / "status.json").read_text()), data)
            self.assertEqual([p.name for p in directory.iterdir()], ["status.json"])

    def test_publication_failure_cleans_temporary_file(self):
        with tempfile.TemporaryDirectory() as temporary:
            with patch.object(health.os, "replace", side_effect=OSError("fixture")):
                with self.assertRaises(OSError):
                    health.publish({}, Path(temporary))
            self.assertEqual(list(Path(temporary).iterdir()), [])

    def test_tls_routes_and_systemd_boundaries(self):
        root = Path(__file__).resolve().parent
        config = (root / "labsphere-https.conf").read_text()
        self.assertIn("return 308 https://172.208.106.244$request_uri", config)
        self.assertIn("ssl_protocols TLSv1.2 TLSv1.3;", config)
        self.assertIn("location ^~ /.well-known/acme-challenge/", config)
        self.assertIn("alias /run/labsphere-health/status.json;", config)
        self.assertIn("expires -1;", config)
        # Browser OIDC is now explicitly allowed; other realms/admin/management stay private.
        self.assertEqual(config.count("proxy_pass http://127.0.0.1:8081;"), 1)
        self.assertIn('realms/cac/(protocol/openid-connect/|login-actions/', config)
        self.assertIn('location /auth/ { return 404; }', config)
        self.assertNotIn('proxy_pass http://127.0.0.1:9000', config)
        self.assertNotIn("$proxy_add_x_forwarded_for", config)
        self.assertIn("location ~* ^/(actuator|metrics|admin|realms|q|swagger-ui|v3/api-docs)", config)
        service = (root / "labsphere-health.service").read_text()
        for boundary in ("ProtectSystem=strict", "RestrictAddressFamilies=AF_UNIX",
                         "NoNewPrivileges=yes", "RuntimeDirectoryPreserve=yes"):
            self.assertIn(boundary, service)
        renewal = (root / "labsphere-cert-renew.timer").read_text()
        self.assertIn("Persistent=true", renewal)
        self.assertIn("OnBootSec=1min", renewal)
        self.assertIn("00,06,12,18:00:00", renewal)


if __name__ == "__main__":
    unittest.main()
