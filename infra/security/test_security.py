"""Offline guards for the local security checks: no Docker, no network."""

import hashlib
import http.client
import http.server
from pathlib import Path
import re
import threading
import unittest

import backup
import check
from token_proxy import TokenProxy

HERE = Path(__file__).resolve().parent


class Echo(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = f"{self.headers.get('Authorization')} {self.path}".encode("latin-1")
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class SecurityChecksTest(unittest.TestCase):
    def test_tools_are_pinned_and_every_check_exists(self):
        for image in (check.TRIVY, check.ZAP, check.K6, check.COSIGN):
            self.assertRegex(image, r"@sha256:[0-9a-f]{64}$")
        for name in check.FULL:
            self.assertTrue(callable(getattr(check.Checks, name)))
        self.assertLess(set(check.DEFAULT), set(check.FULL))

    def test_every_service_image_is_scanned(self):
        self.assertEqual(len(check.IMAGES), 8)
        self.assertEqual({f"labsphere/{s}:local" for s in check.apps.SERVICES} | {check.FRONTEND}, set(check.IMAGES))

    def test_nothing_is_published(self):
        source = (HERE / "check.py").read_text(encoding="utf-8")
        self.assertIn('"--tlog-upload=false"', source)
        self.assertNotRegex(source, r'"(push|login)"')
        self.assertNotIn("docker.sock:", source)

    def test_load_target_matches_the_specification(self):
        script = (HERE / "load.js").read_text(encoding="utf-8")
        self.assertIn("'p(95)<500'", script)
        self.assertEqual(len(re.findall(r"target: 50", script)), 2)

    def test_proxy_replaces_the_token_and_forwards_malformed_addresses(self):
        target = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Echo)
        threading.Thread(target=target.serve_forever, daemon=True).start()
        try:
            with TokenProxy(target.server_address, lambda: "fresh") as proxy:
                client = http.client.HTTPConnection("127.0.0.1", proxy.port, timeout=5)
                client.request("GET", "/a?q=%27", headers={"Authorization": "Bearer stolen"})
                self.assertEqual(client.getresponse().read(), b"Bearer fresh /a?q=%27")
                client.close()
                self.assertEqual(dict(proxy.answers), {200: 1})
        finally:
            target.shutdown()
            target.server_close()

    def test_modified_backup_is_refused(self):
        store = object.__new__(backup.Store)
        store.key = lambda: "0" * 64
        original = store.signature(b"archive")
        self.assertNotEqual(original, store.signature(b"archivf"))
        self.assertNotEqual(original, hashlib.sha256(b"archive").hexdigest())


if __name__ == "__main__":
    unittest.main()
