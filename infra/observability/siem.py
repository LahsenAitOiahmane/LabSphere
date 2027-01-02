#!/usr/bin/env python3
"""Local Elastic stack for LabSphere (SCRUM-97/98). Standard library only.

Usage from the repository root, once the local application is started:
    py -3 infra/observability/siem.py [--project labsphere-local-uca] up|status|down

Credentials are generated into .labsphere-local/<project>/siem and never printed.
No volume is ever deleted.
"""

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import urllib.error
import urllib.request

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "local"))
sys.path.insert(0, str(HERE))
from dev import LocalError, Project, create_or_check_secret, private_directory, require  # noqa: E402
import dashboards  # noqa: E402

SECRETS = ("elastic_password", "kibana_password", "kibana_encryption_key",
           "logstash_password", "siem_db_password")
AUDIT_SCHEMAS = ("equipment", "maintenance", "calibration", "stock", "document", "notification")
RETENTION = "14d"


def database_grants(password):
    """Read-only role limited to the columns the SIEM needs. No before/after values."""
    audit = []
    for schema in AUDIT_SCHEMAS:
        when = "occurred_at" if schema == "document" else "created_at"
        audit.append(f"GRANT USAGE ON SCHEMA {schema} TO svc_siem;\n"
                     f"GRANT SELECT (id, entity_type, entity_id, action, actor, {when})"
                     f" ON {schema}.audit_entries TO svc_siem;")
    return "\n".join([
        r"\set ON_ERROR_STOP 1",
        "SELECT 'CREATE ROLE svc_siem LOGIN' WHERE NOT EXISTS"
        r" (SELECT 1 FROM pg_roles WHERE rolname = 'svc_siem') \gexec",
        "ALTER ROLE svc_siem NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 8"
        f" PASSWORD '{password}';",
        "ALTER ROLE svc_siem SET default_transaction_read_only = on;",
        "GRANT CONNECT ON DATABASE cac, keycloak TO svc_siem;",
        r"\connect cac", *audit,
        r"\connect keycloak",
        "GRANT USAGE ON SCHEMA public TO svc_siem;",
        "GRANT SELECT (id, event_time, type, error, ip_address, client_id, user_id)"
        " ON event_entity TO svc_siem;",
        "GRANT SELECT (id, admin_event_time, operation_type, resource_type, resource_path, error,"
        " ip_address, auth_user_id) ON admin_event_entity TO svc_siem;",
        "GRANT SELECT (id, username) ON user_entity TO svc_siem;",
    ]) + "\n"


def config_hash():
    """Compose ignores edits inside mounted files; this label makes it recreate the containers."""
    digest = hashlib.sha256()
    for folder in ("elasticsearch", "filebeat", "kibana", "logstash"):
        for path in sorted((HERE / folder).rglob("*")):
            if path.is_file():
                digest.update(path.relative_to(HERE).as_posix().encode() + b"\0" + path.read_bytes() + b"\0")
    return digest.hexdigest()[:16]


class Siem:
    def __init__(self, project):
        self.project = project
        self.name = project.name + "-siem"
        self.secret_dir = project.runtime / "siem"
        self.es_port = os.environ.get("SIEM_ELASTICSEARCH_PORT", "9200")
        self.kibana_port = os.environ.get("SIEM_KIBANA_PORT", "5601")
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def secret(self, name):
        return (self.secret_dir / name).read_text(encoding="ascii").strip()

    def initialize(self):
        self.project.check_marker()
        private_directory(self.secret_dir)
        unknown = {path.name for path in self.secret_dir.iterdir()} - set(SECRETS)
        require(not unknown, "Unexpected files in the SIEM secrets directory; inspect privately.")
        for name in SECRETS:
            create_or_check_secret(self.secret_dir / name)
        (self.project.repo / ".labsphere-local" / "logs" / "services").mkdir(parents=True, exist_ok=True)
        (self.project.repo / ".labsphere-local" / "logs" / "auth").mkdir(parents=True, exist_ok=True)

    def environment(self):
        env = {k: v for k, v in os.environ.items() if not k.startswith("COMPOSE_")}
        env.update(self.project.ports)
        env["SIEM_SECRETS_DIR"] = str(self.secret_dir.resolve())
        env["SIEM_CONFIG_HASH"] = config_hash()
        env["SIEM_LOGS_DIR"] = str((self.project.repo / ".labsphere-local" / "logs").resolve())
        return env

    def compose(self, *args, timeout=900, check=True):
        result = subprocess.run(
            [self.project.docker, "--context", self.project.context, "compose",
             "--project-name", self.name, "-f", str(HERE / "compose.yaml"), *args],
            env=self.environment(), capture_output=True, text=True, encoding="utf-8",
            errors="replace", timeout=timeout, check=False)
        if check and result.returncode:
            # Compose errors name services and ports, never secret values.
            tail = "\n".join(result.stderr.strip().splitlines()[-6:])
            raise LocalError(f"docker compose {args[0]} failed:\n{tail}")
        return result.stdout

    def http(self, base, method, path, body=None, *, accepted=(200, 201), raw=None, content_type=None):
        token = base64.b64encode(f"elastic:{self.secret('elastic_password')}".encode()).decode()
        data = raw if raw is not None else json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(base + path, data=data, method=method, headers={
            "Authorization": "Basic " + token, "kbn-xsrf": "labsphere",
            "Content-Type": content_type or "application/json"})
        try:
            with self.opener.open(request, timeout=90) as response:
                text = response.read()
                return json.loads(text) if text else None
        except urllib.error.HTTPError as error:
            if error.code in accepted:
                return None
            detail = error.read().decode("utf-8", "replace")[:600]
            raise LocalError(f"{method} {path.split('?')[0]}: HTTP {error.code} {detail}") from None
        except (urllib.error.URLError, OSError) as error:
            raise LocalError(f"{method} {path.split('?')[0]}: service unavailable") from error

    def es(self, method, path, body=None, **options):
        return self.http(f"http://127.0.0.1:{self.es_port}", method, path, body, **options)

    def kibana(self, method, path, body=None, **options):
        return self.http(f"http://127.0.0.1:{self.kibana_port}", method, path, body, **options)

    def provision_database(self):
        self.project.check_owned_resources()
        container = self.project.compose("ps", "--quiet", "postgres").stdout.strip()
        require(bool(container), "Start the local application first (infra/local/start-all.ps1).")
        # Standard input keeps the generated password out of process arguments.
        result = subprocess.run(
            [self.project.docker, "--context", self.project.context, "exec", "-i", container,
             "psql", "-q", "-U", "postgres", "-d", "postgres"],
            input=database_grants(self.secret("siem_db_password")), capture_output=True,
            text=True, encoding="utf-8", timeout=60, check=False)
        require(result.returncode == 0,
                "Database grants failed: every LabSphere service must have started once.")

    def provision_elasticsearch(self):
        self.es("POST", "/_security/user/kibana_system/_password",
                {"password": self.secret("kibana_password")})
        self.es("PUT", "/_security/role/logstash_labsphere", {
            "cluster": ["monitor"],
            "indices": [{"names": ["logs-labsphere.*-local"],
                         "privileges": ["create_doc", "auto_configure"]}]})
        self.es("PUT", "/_security/user/logstash_labsphere", {
            "password": self.secret("logstash_password"), "roles": ["logstash_labsphere"],
            "full_name": "Logstash (write only)"})
        self.es("PUT", "/_index_template/logs-labsphere", {
            "index_patterns": ["logs-labsphere.*-local"], "priority": 500, "data_stream": {},
            "composed_of": ["logs@mappings", "ecs@mappings"],
            "template": {"settings": {"number_of_replicas": 0, "refresh_interval": "2s"},
                         "lifecycle": {"data_retention": RETENTION}}})
        # Created up front so that dashboards and rules work before the first event.
        for dataset in dashboards.DATASETS:
            self.es("PUT", f"/_data_stream/logs-{dataset}-local", accepted=(200, 400))

    def provision_kibana(self):
        objects = "\n".join(json.dumps(item) for item in dashboards.build()).encode()
        boundary = "labsphere-siem-objects"
        body = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="labsphere.ndjson"\r\n'
                "Content-Type: application/ndjson\r\n\r\n").encode() + objects + f"\r\n--{boundary}--\r\n".encode()
        result = self.kibana("POST", "/api/saved_objects/_import?overwrite=true", raw=body,
                             content_type=f"multipart/form-data; boundary={boundary}")
        require(result["success"], "Dashboard import failed: " + json.dumps(result.get("errors"))[:600])
        print(f"Kibana: {result['successCount']} objects imported")
        self.kibana("POST", "/api/detection_engine/index")
        existing = {rule["rule_id"]: rule["type"] for rule in
                    self.kibana("GET", "/api/detection_engine/rules/_find?per_page=100")["data"]}
        rules = json.loads((HERE / "rules.json").read_text(encoding="utf-8"))
        for rule in rules:
            kind = existing.get(rule["rule_id"])
            if kind not in (None, rule["type"]):
                # Kibana cannot change the type of a rule. Its past alerts are kept.
                self.kibana("DELETE", "/api/detection_engine/rules?rule_id=" + rule["rule_id"])
                kind = None
            method = "PUT" if kind else "POST"
            self.kibana(method, "/api/detection_engine/rules", rule)
        print(f"Elastic Security: {len(rules)} detection rules enabled")

    def up(self):
        self.initialize()
        self.provision_database()
        print("PostgreSQL: read-only svc_siem role ready")
        self.compose("config", "--quiet")
        self.compose("up", "--detach", "--wait", "--wait-timeout", "300", "elasticsearch")
        self.provision_elasticsearch()
        print("Elasticsearch: healthy, accounts and retention ready")
        self.compose("up", "--detach", "--build", "--wait", "--wait-timeout", "420")
        print("Kibana, Logstash, Filebeat: healthy")
        self.provision_kibana()
        self.status()
        print(f"SIEM_READY: http://localhost:{self.kibana_port}  (user: elastic)")
        print(f"Password file: {self.secret_dir / 'elastic_password'}")

    def count(self, dataset):
        return self.es("GET", f"/logs-{dataset}-local/_count")["count"]

    def status(self):
        for line in self.compose("ps", "--format", "{{.Service}}: {{.Status}}").splitlines():
            print(line)
        for dataset in dashboards.DATASETS:
            print(f"logs-{dataset}-local: {self.count(dataset)} events")

    def down(self):
        self.compose("down")
        print("SIEM containers stopped; data volumes and credentials kept.")


def wait_until(description, check, seconds):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        time.sleep(3)
    raise LocalError(f"Timeout: {description}")


def open_siem(name):
    project = Project(name)
    project.select_docker()
    project.check_marker()
    return Siem(project)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--project", default="labsphere-local-uca")
    parser.add_argument("command", choices=("up", "status", "down"))
    args = parser.parse_args()
    try:
        getattr(open_siem(args.project), args.command)()
    except (LocalError, subprocess.TimeoutExpired) as error:
        print(error, file=sys.stderr)
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
