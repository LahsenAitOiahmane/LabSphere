#!/usr/bin/env python3
"""Local-only dependency bootstrap. Standard library, no VM credentials or reset."""

import argparse
import base64
import csv
import functools
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import stat
import subprocess
import sys
import urllib.error
import urllib.request

REPO = Path(__file__).resolve().parents[2]
LOCAL = REPO / "infra" / "local"
SERVICES = ("postgres", "rabbitmq", "redis", "keycloak")
SECRET_NAMES = (
    "postgres_admin_password", "keycloak_db_password", "equipment_db_password",
    "maintenance_db_password", "calibration_db_password", "stock_db_password",
    "document_db_password", "notification_db_password", "rabbitmq_admin_password",
    "redis_password", "keycloak_admin_password",
)
APP_AMQP_SECRETS = ("maintenance_rabbitmq_password", "stock_rabbitmq_password",
                    "calibration_rabbitmq_password", "notification_rabbitmq_password")
PORT_DEFAULTS = {
    "LABSPHERE_LOCAL_POSTGRES_PORT": "15432",
    "LABSPHERE_LOCAL_REDIS_PORT": "16379",
    "LABSPHERE_LOCAL_AMQP_PORT": "15673",
    "LABSPHERE_LOCAL_RABBITMQ_PORT": "15672",
    "LABSPHERE_LOCAL_KEYCLOAK_PORT": "8081",
}
LABELS = {"labsphere.environment": "local", "labsphere.managed-by": "local-dev-helper"}


class LocalError(Exception):
    """Actionable failure without echoing credentials, process output or tokens."""


def require(condition, message):
    if not condition:
        raise LocalError(message)


def run(argv, *, env=None, check=True, timeout=60):
    try:
        result = subprocess.run(
            argv, env=env, text=True, encoding="utf-8", errors="replace",
            capture_output=True, timeout=timeout, check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise LocalError("Command unavailable or timed out; check prerequisites locally.") from exc
    if check and result.returncode:
        raise LocalError("Command failed; check Docker status/ports and the troubleshooting guide.")
    return result


def reject_link(path):
    require(
        not path.is_symlink() and not getattr(path, "is_junction", lambda: False)(),
        "Refusing a symlink/junction in local runtime state.",
    )


@functools.lru_cache(maxsize=1)
def windows_sid():
    rows = list(csv.reader(run(["whoami.exe", "/user", "/fo", "csv", "/nh"]).stdout.splitlines()))
    sid = rows[0][-1] if rows and rows[0] else ""
    require(bool(re.fullmatch(r"S-1-(?:\d+-)+\d+", sid)), "Cannot resolve current Windows SID.")
    return sid


def protect_path(path, directory=False):
    if os.name != "nt":
        require(path.stat().st_uid == os.getuid(), "Runtime path must belong to the current user.")
        path.chmod(0o700 if directory else 0o444)
        return
    # Persist only the DACL, without asking for audit/SACL privileges.
    # Paths/SID are data in environment variables, never interpolated shell code.
    script = """
$ErrorActionPreference = 'Stop'
$sid = [System.Security.Principal.SecurityIdentifier]::new($env:LABSPHERE_ACL_SID)
if ($env:LABSPHERE_ACL_DIRECTORY -eq '1') {
  $item = [System.IO.DirectoryInfo]::new($env:LABSPHERE_ACL_TARGET)
  $flags = 'OICI'
} else {
  $item = [System.IO.FileInfo]::new($env:LABSPHERE_ACL_TARGET)
  $flags = ''
}
$sections = [System.Security.AccessControl.AccessControlSections]::Access -bor [System.Security.AccessControl.AccessControlSections]::Owner
if ($item.PSObject.Methods.Name -contains 'GetAccessControl') {
  $acl = $item.GetAccessControl($sections)
} else {
  $acl = [System.IO.FileSystemAclExtensions]::GetAccessControl($item, $sections)
}
if ($acl.GetOwner([System.Security.Principal.SecurityIdentifier]).Value -ne $sid.Value) {
  throw 'Runtime path must belong to the current user.'
}
$acl.SetSecurityDescriptorSddlForm(('D:P(A;' + $flags + ';FA;;;' + $sid.Value + ')'), [System.Security.AccessControl.AccessControlSections]::Access)
if ($item.PSObject.Methods.Name -contains 'SetAccessControl') {
  $item.SetAccessControl($acl)
} else {
  [System.IO.FileSystemAclExtensions]::SetAccessControl($item, $acl)
}
"""
    env = os.environ.copy()
    env.update(LABSPHERE_ACL_SID=windows_sid(), LABSPHERE_ACL_TARGET=str(path),
               LABSPHERE_ACL_DIRECTORY="1" if directory else "0")
    run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script], env=env)


def private_directory(path):
    reject_link(path)
    path.mkdir(mode=0o700, exist_ok=True)
    require(path.is_dir(), "Runtime path is not a directory.")
    protect_path(path, directory=True)


def validate_project(project):
    require(bool(re.fullmatch(r"labsphere-local(?:-[a-z0-9]+)*", project)) and len(project) <= 60,
            "Project must be labsphere-local or labsphere-local-<lowercase-suffix> (max60).")
    return project


def read_ports(path, environ):
    ports = PORT_DEFAULTS.copy()
    if path.exists():
        reject_link(path)
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            key, sep, value = line.partition("=")
            require(bool(sep) and key in ports, "Local .env accepts only documented port keys.")
            ports[key] = value.strip()
    ports.update({key: environ[key] for key in ports if key in environ})
    require(all(re.fullmatch(r"[0-9]{4,5}", value) and 1024 <= int(value) <= 65535
                for value in ports.values()), "Local ports must be integers1024..65535.")
    require(len(set(map(int, ports.values()))) == len(ports), "Local ports must be distinct.")
    return ports


def create_or_check_secret(path):
    reject_link(path)
    if not path.exists():
        flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0)
        with os.fdopen(os.open(path, flags, 0o600), "w", encoding="ascii", newline="\n") as handle:
            handle.write(secrets.token_hex(32) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
    info = path.stat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, "Secret must be a regular unlinked file.")
    require(info.st_size == 65 and re.fullmatch(rb"[0-9a-f]{64}\n", path.read_bytes()) is not None,
            "Invalid existing local secret; refusing overwrite or implicit rotation.")
    protect_path(path)


def decode_objects(text):
    if not text.strip():
        return []
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        return [json.loads(line) for line in text.splitlines() if line.strip()]
    return parsed if isinstance(parsed, list) else [parsed]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise LocalError("Local health check refused an HTTP redirect.")


def http_json(port, path, credential=None):
    request = urllib.request.Request(f"http://127.0.0.1:{port}{path}")
    if credential:
        encoded = base64.b64encode(credential.encode("ascii")).decode("ascii")
        request.add_header("Authorization", "Basic " + encoded)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(request, timeout=15) as response:
            return json.load(response)
    except (urllib.error.URLError, ValueError) as exc:
        raise LocalError("Local HTTP/JSON verification failed; no credentials/output logged.") from exc


class Project:
    def __init__(self, name="labsphere-local", repo=REPO):
        self.name = validate_project(name)
        self.repo = repo
        self.local = repo / "infra" / "local"
        self.runtime = repo / ".labsphere-local" / name
        self.secret_dir = self.runtime / "secrets"
        self.context = None
        self.docker = shutil.which("docker")
        self.ports = read_ports(self.local / ".env", os.environ)

    def initialize(self):
        for directory in (self.repo / ".labsphere-local", self.runtime, self.secret_dir):
            private_directory(directory)
        local_secrets = SECRET_NAMES + APP_AMQP_SECRETS
        unknown = set(path.name for path in self.secret_dir.iterdir()) - set(local_secrets)
        require(not unknown, "Unexpected files in local secrets directory; inspect privately.")
        for name in local_secrets:
            create_or_check_secret(self.secret_dir / name)
        marker = self.runtime / "project.json"
        reject_link(marker)
        if not marker.exists():
            with marker.open("x", encoding="utf-8") as handle:
                json.dump({"version": 1, "project": self.name}, handle)
        self.check_marker()

    def check_marker(self):
        for path in (self.repo / ".labsphere-local", self.runtime, self.secret_dir,
                     self.runtime / "project.json"):
            reject_link(path)
        marker = json.loads((self.runtime / "project.json").read_text(encoding="utf-8"))
        require(marker == {"version": 1, "project": self.name}, "Invalid local project marker.")

    def select_docker(self, engine=True):
        require(bool(self.docker), "Docker CLI missing; install/start a local Linux-container engine.")
        docker_host = os.environ.get("DOCKER_HOST", "")
        require(not docker_host or docker_host.startswith(("unix://", "npipe://")),
                "Remote/tcp DOCKER_HOST refused; local dependencies must not target a server.")
        context = run([self.docker, "context", "show"]).stdout.strip()
        require(bool(context), "No Docker context selected.")
        detail = json.loads(run([self.docker, "context", "inspect", context]).stdout)
        endpoint = detail[0]["Endpoints"]["docker"]["Host"]
        require(endpoint.startswith(("unix://", "npipe://")), "Remote Docker context refused.")
        self.context = context
        self.docker_call("compose", "version", "--short")
        if engine:
            info = self.docker_call("info", "--format", "{{.OSType}}", check=False)
            require(info.returncode == 0, "Local Docker engine unavailable; start Docker Desktop/Linux engine. No engine settings changed.")
            require(info.stdout.strip() == "linux", "Use a local Linux-container Docker engine (not Windows containers).")

    def docker_call(self, *args, check=True, timeout=60):
        require(bool(self.context), "Docker context not validated.")
        return run([self.docker, "--context", self.context, *args], check=check, timeout=timeout)

    def environment(self):
        env = {key: value for key, value in os.environ.items() if not key.startswith("COMPOSE_")}
        env.update(self.ports)
        env["LABSPHERE_LOCAL_SECRETS_DIR"] = str(self.secret_dir.resolve())
        return env

    def compose(self, *args, check=True, timeout=60):
        require(bool(self.context), "Docker context not validated.")
        return run([
            self.docker, "--context", self.context, "compose", "--project-name", self.name,
            "--project-directory", str(self.local), "--env-file", str(self.local / ".env.example"),
            "-f", str(self.local / "compose.yaml"), *args,
        ], env=self.environment(), check=check, timeout=timeout)

    def check_owned_resources(self):
        self.check_marker()
        # Fail closed on an existing same-name project not created by this helper.
        for kind in ("container", "volume", "network"):
            ids = self.docker_call(kind, "ls", "--all" if kind == "container" else "--quiet",
                                   *([] if kind != "container" else ["--quiet"]),
                                   "--filter", f"label=com.docker.compose.project={self.name}").stdout.split()
            for resource in ids:
                field = ".Config.Labels" if kind == "container" else ".Labels"
                labels = json.loads(self.docker_call(kind, "inspect", "--format",
                                                     "{{json " + field + "}}", resource).stdout)
                require(isinstance(labels, dict) and all(labels.get(k) == v for k, v in LABELS.items()),
                        "Existing resource is not helper-owned; use another local project name.")

    def check_config(self):
        model = json.loads(self.compose("config", "--format", "json").stdout)
        require(model.get("name") == self.name, "Compose project identity mismatch.")
        require(set(model["services"]) == set(SERVICES), "Unexpected local Compose services.")
        require(set(model.get("secrets", {})) == set(SECRET_NAMES), "Unexpected local secret definitions.")
        for name, secret in model["secrets"].items():
            reject_link(Path(secret["file"]))
            require(Path(secret["file"]).resolve() == self.secret_dir.resolve() / name,
                    "Secret source is outside this local project.")
        for kind in ("networks", "volumes"):
            for resource in model[kind].values():
                require(not resource.get("external") and resource.get("name", "").startswith(self.name + "_"),
                        "External/shared resources refused by local Compose.")
        allowed_binds = {
            (self.repo / "infra/compose" / relative).resolve() for relative in (
                "postgres/init.sh", "rabbitmq/entrypoint.sh", "redis/entrypoint.sh",
                "keycloak/entrypoint.sh", "keycloak/cac-realm.json",
                "keycloak/themes/labsphere",
            )
        }
        for service in model["services"].values():
            require("@sha256:" in service["image"], "Unpinned local dependency image.")
            require(all(service.get("labels", {}).get(k) == v for k, v in LABELS.items()),
                    "Missing local ownership labels.")
            require(not service.get("privileged") and service.get("network_mode") != "host",
                    "Privileged/host networking refused.")
            require(all(port.get("host_ip") == "127.0.0.1" for port in service.get("ports", [])),
                    "Local ports must be loopback-only.")
            for mount in service.get("volumes", []):
                if mount["type"] == "bind":
                    require(mount.get("read_only") and Path(mount["source"]).resolve() in allowed_binds,
                            "Unexpected/writable host bind mount refused.")
        return model

    def sql(self, database, query):
        return self.compose("exec", "-T", "postgres", "psql", "-U", "postgres", "-d", database,
                            "-v", "ON_ERROR_STOP=1", "-Atc", query).stdout.strip()

    def verify(self):
        self.check_owned_resources()
        model = self.check_config()
        for name in SERVICES:
            container = self.compose("ps", "--quiet", name).stdout.strip()
            require(bool(container), f"{name}: container not running.")
            health = self.docker_call("inspect", "--format", "{{.State.Health.Status}}", container).stdout.strip()
            require(health == "healthy", f"{name}: not healthy.")
            bindings = json.loads(self.docker_call("inspect", "--format", "{{json .NetworkSettings.Ports}}", container).stdout)
            actual = sorted((str(target.split("/")[0]), item["HostIp"], item["HostPort"])
                            for target, entries in bindings.items() for item in (entries or []))
            expected = sorted((str(p["target"]), "127.0.0.1", str(p["published"]))
                              for p in model["services"][name].get("ports", []))
            require(actual == expected, "Unexpected runtime network port bindings.")
            print(f"{name}: healthy, loopback bindings verified")
        query = """
SELECT count(*)=6 AND bool_and(NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole)
FROM pg_roles WHERE rolname IN ('svc_equipment','svc_maintenance','svc_calibration',
'svc_stock','svc_document','svc_notification');
SELECT count(*)=7 FROM pg_namespace WHERE nspname IN
('equipment','maintenance','calibration','stock','document','notification','audit');
SELECT NOT has_schema_privilege('svc_equipment','stock','USAGE');
SELECT NOT has_database_privilege('svc_equipment','keycloak','CONNECT');
"""
        require(self.sql("cac", query).splitlines() == ["t"] * 4, "PostgreSQL isolation check failed.")
        positive = self.compose("exec", "-T", "postgres", "bash", "-c",
                                'export PGPASSWORD="$(cat /run/secrets/equipment_db_password)"; '
                                'psql -h 127.0.0.1 -U svc_equipment -d cac -Atc "SELECT current_user"')
        require(positive.stdout.strip() == "svc_equipment", "Service database login failed.")
        negative = self.compose("exec", "-T", "postgres", "sh", "-c",
                                'PGPASSWORD=deliberately-invalid psql -h 127.0.0.1 -U svc_equipment '
                                '-d cac -Atc "SELECT 1"', check=False)
        require(negative.returncode != 0 and "password authentication failed" in negative.stderr,
                "Wrong-password rejection was not verified.")
        positive = self.compose("exec", "-T", "redis", "sh", "-c",
                                'REDISCLI_AUTH="$(cat /run/secrets/redis_password)" redis-cli ping')
        negative = self.compose("exec", "-T", "redis", "redis-cli", "ping")
        require(positive.stdout.strip() == "PONG" and "NOAUTH" in negative.stdout,
                "Redis positive/negative authentication failed.")
        credential = "labsphere_admin:" + (self.secret_dir / "rabbitmq_admin_password").read_text().strip()
        overview = http_json(self.ports["LABSPHERE_LOCAL_RABBITMQ_PORT"], "/api/overview", credential)
        require(bool(overview.get("rabbitmq_version")), "RabbitMQ API verification failed.")
        document = http_json(self.ports["LABSPHERE_LOCAL_KEYCLOAK_PORT"],
                             "/realms/cac/.well-known/openid-configuration")
        issuer = f"http://localhost:{self.ports['LABSPHERE_LOCAL_KEYCLOAK_PORT']}/realms/cac"
        require(document.get("issuer") == issuer, "Keycloak discovery issuer mismatch.")
        roles = self.sql("keycloak", "SELECT count(*) FROM keycloak_role WHERE realm_id="
                         "(SELECT id FROM realm WHERE name='cac') AND name IN "
                         "('DIRECTEUR','QUALITE','RESPONSABLE_POLE','TECHNICIEN','UTILISATEUR');")
        pkce = self.sql("keycloak", "SELECT value FROM client_attributes WHERE client_id="
                        "(SELECT id FROM client WHERE client_id='labsphere-frontend-dev') "
                        "AND name='pkce.code.challenge.method';")
        require(roles == "5" and pkce == "S256", "Local realm role/PKCE verification failed.")
        print("LOCAL_VERIFICATION_PASSED: PostgreSQL isolation/auth, Redis auth, RabbitMQ API, OIDC roles/PKCE")


def doctor(project):
    print("Python: " + sys.version.split()[0])
    failed = False
    for name, args in (("java", ["-version"]), ("node", ["--version"])):
        executable = shutil.which(name)
        if not executable:
            print(f"{name}: missing (needed to run application sources, not dependency containers)")
        else:
            result = run([executable, *args], check=False)
            print(name + ": " + (result.stdout or result.stderr).splitlines()[0])
    try:
        project.select_docker()
        print("Docker: local Linux engine and Compose available")
    except LocalError as exc:
        print("Docker: " + str(exc))
        failed = True
    return 1 if failed else 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", default="labsphere-local", help="isolated local project name")
    parser.add_argument("command", choices=("init", "config", "doctor", "up", "verify", "status", "down"))
    args = parser.parse_args(argv)
    try:
        require(sys.version_info >= (3, 12), "Python3.12+ required.")
        project = Project(args.project)
        if args.command == "doctor":
            return doctor(project)
        if args.command in ("init", "config", "up"):
            project.initialize()
        else:
            project.check_marker()
        if args.command == "init":
            print("Local secrets initialized/preserved; values not printed. Directory: " + str(project.secret_dir))
            return 0
        project.select_docker(engine=args.command != "config")
        if args.command == "config":
            project.check_config()
            print("LOCAL_CONFIG_VALID")
            return 0
        project.check_owned_resources()
        if args.command == "up":
            project.check_config()
            project.compose("up", "-d", "--wait", "--wait-timeout", "420", timeout=900)
            project.verify()
        elif args.command == "verify":
            project.verify()
        elif args.command == "status":
            for item in decode_objects(project.compose("ps", "--all", "--format", "json").stdout):
                print(f"{item.get('Service')}: {item.get('State')}, {item.get('Health')}")
        else:
            project.compose("down", timeout=180)
            print("Local containers/network stopped; database volumes and secrets preserved.")
        return 0
    except (LocalError, OSError, ValueError, KeyError, TypeError) as exc:
        # Arbitrary OS/JSON exceptions may include data: print only known-safe LocalError text.
        print("ERROR: " + (str(exc) if isinstance(exc, LocalError)
                           else "Invalid/unavailable local state; inspect the troubleshooting guide."), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
