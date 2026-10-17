"""Read-only HTTPS boundary checks; normal system CA and IP validation, never -k."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
import re
import socket
import urllib.error
import urllib.request

BASE = "https://172.208.106.244"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def get(path):
    try:
        with urllib.request.urlopen(BASE + path, timeout=15) as response:
            return response.status, response.headers, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.headers, b""


def main():
    try:
        urllib.request.build_opener(NoRedirect).open("http://172.208.106.244/health?check=1", timeout=15)
        raise AssertionError("HTTP must redirect")
    except urllib.error.HTTPError as error:
        assert error.code == 308
        assert error.headers["Location"] == BASE + "/health?check=1"
    code, headers, body = get("/")
    assert code == 200 and b"LabSphere" in body and b"Welcome to nginx" not in body
    assert headers.get("X-LabSphere-Environment") == "dev"
    assets = re.findall(r'(?:src|href)="(/assets/[^"<>]+)"', body.decode())
    assert len(assets) >= 2
    for path in assets:
        assert get(path)[0] == 200, "Built asset not reachable"
    results = {"/": 200, "built_assets": len(assets), "http_redirect": 308}
    code, headers, document = get("/health/status")
    assert code == 200 and "no-cache" in headers.get("Cache-Control", "")
    data = json.loads(document)
    assert set(data) == {"checkedAt", "services"}
    age = (datetime.now(timezone.utc) - datetime.fromisoformat(data["checkedAt"])).total_seconds()
    assert -10 <= age <= 90, "Health collector is stale"
    expected_ids = {"frontend", "api-gateway", "equipment", "maintenance", "calibration", "stock",
                    "document", "notification", "identity", "database", "messaging", "cache"}
    assert {item["id"] for item in data["services"]} == expected_ids
    assert len(data["services"]) == 12
    for item in data["services"]:
        assert set(item) == {"id", "status"} and item["status"] in {"up", "down", "unknown"}
    results["service_states"] = {item["id"]: item["status"] for item in data["services"]}
    for path, expected in (("/api/v1/not-implemented", 401),
                           ("/actuator/health", 404), ("/admin/", 404),
                           ("/realms/cac/", 404), ("/v3/api-docs", 404),
                           ("/swagger-ui/", 404)):
        code = get(path)[0]
        assert code == expected, path + " unexpected response " + str(code)
        results[path] = code
    def private_port(port):
        try:
            with socket.create_connection(("172.208.106.244", port), timeout=3):
                return port, "UNEXPECTEDLY_PUBLIC"
        except OSError:
            return port, "unreachable"
    with ThreadPoolExecutor(max_workers=8) as pool:
        ports = dict(pool.map(private_port, [*range(8080, 8089), 15672, 5432, 6379, 5672]))
    assert all(value == "unreachable" for value in ports.values()), ports
    results["private_ports"] = ports
    print(json.dumps(results, sort_keys=True))


if __name__ == "__main__":
    main()
