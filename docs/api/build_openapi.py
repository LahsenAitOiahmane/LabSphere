"""Builds the consolidated LabSphere API contract (SCRUM-102).

Each domain service owns its OpenAPI file (checked by its *ContractTest). This
script merges them into one document served behind the API gateway, plus a
self-contained HTML page to read it in a browser.

    py -3 docs/api/build_openapi.py          # regenerate
    py -3 docs/api/build_openapi.py --check  # fail if the files are stale
"""

from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent
SERVICES = [
    ("Équipements", "equipment", "Equipment"),
    ("Maintenance", "maintenance", "Maintenance"),
    ("Étalonnages et qualité", "calibration", "Calibration"),
    ("Stocks", "stock", "Stock"),
    ("Documents", "document", "Document"),
    ("Alertes et notifications", "notification", "Notification"),
]
SECTIONS = ("parameters", "responses", "schemas")
METHODS = ("get", "put", "post", "delete", "patch")


def load(service: str) -> dict:
    folder = ROOT / "backend" / f"{service}-service" / "src" / "main" / "resources" / "openapi"
    (path,) = folder.glob("*.yaml")
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def rewrite_refs(node, renames: dict[str, str]):
    if isinstance(node, dict):
        return {
            key: (renames.get(value, value) if key == "$ref" else rewrite_refs(value, renames))
            for key, value in node.items()
        }
    if isinstance(node, list):
        return [rewrite_refs(item, renames) for item in node]
    return node


def merge() -> dict:
    specs = {service: load(service) for _, service, _ in SERVICES}
    # A component name defined differently by two services is prefixed with
    # the service name in both; identical definitions are shared.
    renames: dict[str, dict[str, str]] = {service: {} for service in specs}
    for section in SECTIONS:
        owners: dict[str, list[str]] = {}
        for service, spec in specs.items():
            for name in spec.get("components", {}).get(section, {}):
                owners.setdefault(name, []).append(service)
        for name, services in owners.items():
            bodies = [specs[s]["components"][section][name] for s in services]
            if len(services) > 1 and any(b != bodies[0] for b in bodies):
                for _, service, prefix in SERVICES:
                    if service in services:
                        renames[service][f"#/components/{section}/{name}"] = (
                            f"#/components/{section}/{prefix}{name}"
                        )

    merged = {
        "openapi": "3.1.0",
        "info": {
            "title": "LabSphere API",
            "version": "1.0.0",
            "description": (
                "Contrat consolidé des services métier de LabSphere, tel qu'exposé par "
                "l'API gateway. Généré par docs/api/build_openapi.py à partir des fichiers "
                "OpenAPI de chaque service : ne pas modifier à la main.\n\n"
                "Chaque appel exige un jeton Keycloak (realm cac) dans l'en-tête "
                "Authorization: Bearer. Le serveur applique les droits par rôle et par pôle. "
                "Les modifications d'une fiche existante exigent If-Match (ETag) ; les "
                "erreurs suivent RFC 7807 (application/problem+json)."
            ),
        },
        "servers": [{"url": "http://localhost:8080", "description": "API gateway (local)"}],
        "security": [{"bearer": []}],
        "tags": [],
        "paths": {},
        "components": {
            "securitySchemes": {
                "bearer": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}
            },
            **{section: {} for section in SECTIONS},
        },
    }
    for tag, service, prefix in SERVICES:
        spec = rewrite_refs(copy.deepcopy(specs[service]), renames[service])
        merged["tags"].append(
            {"name": tag, "description": spec["info"].get("description", "").strip()}
        )
        for path, item in spec["paths"].items():
            if path in merged["paths"]:
                raise SystemExit(f"Chemin déclaré deux fois : {path}")
            for method in METHODS:
                if method in item:
                    item[method]["tags"] = [tag]
                    item[method].pop("security", None)
            merged["paths"][path] = item
        for section in SECTIONS:
            for name, body in spec.get("components", {}).get(section, {}).items():
                ref = f"#/components/{section}/{name}"
                key = f"{prefix}{name}" if ref in renames[service] else name
                merged["components"][section][key] = body
    return merged


def render(merged: dict) -> tuple[str, str]:
    text = yaml.safe_dump(merged, allow_unicode=True, sort_keys=False, width=100)
    yaml_text = "# Généré par docs/api/build_openapi.py — ne pas modifier à la main.\n" + text
    spec_json = json.dumps(merged, ensure_ascii=False).replace("</", "<\\/")
    html = HTML.replace("__SPEC__", spec_json)
    return yaml_text, html


HTML = """<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LabSphere API</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui.min.css">
<style>body{margin:0;background:#fff}.topbar{display:none}</style>
</head>
<body>
<div id="api"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui-bundle.min.js"></script>
<script>
// Lecture seule : le contrat est intégré à la page, aucun appel n'est envoyé.
SwaggerUIBundle({
  spec: __SPEC__,
  dom_id: '#api',
  docExpansion: 'none',
  defaultModelsExpandDepth: 0,
  supportedSubmitMethods: [],
});
</script>
</body>
</html>
"""


def main() -> int:
    yaml_text, html = render(merge())
    targets = {OUT / "labsphere-openapi.yaml": yaml_text, OUT / "index.html": html}
    if "--check" in sys.argv:
        stale = [p.name for p, text in targets.items()
                 if not p.exists() or p.read_text(encoding="utf-8") != text]
        if stale:
            print("Contrat consolidé périmé : " + ", ".join(stale)
                  + ". Lancez py -3 docs/api/build_openapi.py")
            return 1
        print("OPENAPI_UP_TO_DATE")
        return 0
    for path, text in targets.items():
        path.write_text(text, encoding="utf-8", newline="\n")
    merged = yaml.safe_load(yaml_text)
    operations = sum(1 for item in merged["paths"].values() for m in METHODS if m in item)
    print(f"OPENAPI_BUILT {len(merged['paths'])} chemins, {operations} opérations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
