"""Offline policy regressions; real nginx parsing/HTTP probes are separate."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parent


class EdgePolicyTest(unittest.TestCase):
    def setUp(self):
        self.config = (ROOT / "labsphere-http.conf").read_text(encoding="utf-8")

    def test_only_standard_http_listener_is_added(self):
        self.assertEqual(re.findall(r"listen ([^;]+);", self.config),
                         ["80 default_server", "[::]:80 default_server"])

    def test_only_loopback_ui_and_gateway_are_upstreams(self):
        self.assertEqual(re.findall(r"proxy_pass ([^;]+);", self.config),
                         ["http://127.0.0.1:8080", "http://127.0.0.1:8088"])

    def test_api_path_is_preserved(self):
        self.assertIn("location /api/", self.config)
        self.assertIn("proxy_pass http://127.0.0.1:8080;", self.config)
        self.assertNotIn("proxy_pass http://127.0.0.1:8080/;", self.config)

    def test_admin_and_diagnostics_are_not_spa_routes(self):
        self.assertIn("(actuator|metrics|admin|realms|q|swagger-ui|v3/api-docs)", self.config)
        self.assertIn("return 404;", self.config)

    def test_client_cannot_spoof_forwarded_chain(self):
        self.assertEqual(self.config.count("proxy_set_header X-Forwarded-For $remote_addr;"), 2)
        self.assertNotIn("$proxy_add_x_forwarded_for", self.config)

    def test_bounds_and_environment_are_explicit(self):
        for directive in ("client_max_body_size 10m;", "limit_req_status 429;",
                          "proxy_connect_timeout 5s;", "X-LabSphere-Environment dev"):
            self.assertIn(directive, self.config)
        self.assertNotIn("Strict-Transport-Security", self.config)

    def test_api_accepts_a_full_document_upload(self):
        # Same bound as the gateway (11 MiB): a 10 MiB file plus multipart framing.
        api = self.config.split("location /api/ {", 1)[1].split("}", 1)[0]
        self.assertIn("client_max_body_size 11m;", api)

    def test_installer_validates_before_reload_and_restores(self):
        script = (ROOT / "install.sh").read_text(encoding="utf-8")
        self.assertLess(script.index("if ! nginx -t"), script.index("systemctl reload nginx"))
        self.assertIn("restore;", script)
        self.assertIn("Unexpected default site", script)
        self.assertIn("Refusing a symlink target", script)
        self.assertNotIn("docker", script.lower().split("set -eeuo pipefail", 1)[1])

    def test_https_access_log_omits_oidc_queries_and_sensitive_headers(self):
        config=(ROOT/'labsphere-https.conf').read_text()
        log=re.search(r'log_format labsphere_public ([^;]+);',config).group(1)
        self.assertIn('$uri',log)
        for forbidden in ('$request_uri','$args','$http_referer','$http_authorization','$http_cookie'):
            self.assertNotIn(forbidden,log)
        self.assertNotRegex(log,r'\$request(?:\s|[\"\'])')
        self.assertEqual(config.count('access_log /var/log/nginx/labsphere-access.log labsphere_public;'),2)


if __name__ == "__main__":
    unittest.main()
