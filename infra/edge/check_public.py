"""Read-only HTTP preview checks. Never send credentials to this HTTP endpoint."""
import json
import re
import urllib.error
import urllib.request

BASE = "http://172.208.106.244"


def get(path):
    try:
        with urllib.request.urlopen(BASE + path, timeout=15) as response:
            return response.status, response.headers, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.headers, b""


def main():
    code, headers, body = get("/")
    assert code == 200 and b"LabSphere" in body and b"Welcome to nginx" not in body
    assert headers.get("X-LabSphere-Environment") == "dev"
    assets = re.findall(r'(?:src|href)="(/assets/[^"<>]+)"', body.decode())
    assert len(assets) >= 2
    for path in assets:
        assert get(path)[0] == 200, "Built asset not reachable"
    results = {"/": 200, "built_assets": len(assets)}
    for path, expected in (("/api/v1/not-implemented", 401),
                           ("/actuator/health", 404), ("/admin/", 404),
                           ("/realms/cac/", 404), ("/v3/api-docs", 404),
                           ("/swagger-ui/", 404)):
        code = get(path)[0]
        assert code == expected, path + " unexpected response " + str(code)
        results[path] = code
    print(json.dumps(results, sort_keys=True))


if __name__ == "__main__":
    main()
