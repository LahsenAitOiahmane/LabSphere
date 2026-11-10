#!/usr/bin/env python3
"""Provision the dedicated maintenance-to-stock path through loopback management."""

import argparse
import base64
import json
import os
from pathlib import Path
import secrets
import sys
import urllib.error
import urllib.request

VHOST = "labsphere"
EXCHANGE = "labsphere.maintenance.events"
QUEUE = "labsphere.stock.piece-used.v1"
DEAD_EXCHANGE = "labsphere.stock.dead"
DEAD_QUEUE = QUEUE + ".dead"
ROUTING_KEY = "PieceUsed.v1"
AZURE_SECRETS = Path("/srv/labsphere/config/secrets")
ENABLE_FILE = Path("/etc/labsphere-delivery/piece-used-enabled")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def broker(port, admin_password):
    auth = base64.b64encode(("labsphere_admin:" + admin_password).encode()).decode()
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

    def request(method, path, data=None, *, missing_ok=False):
        body = json.dumps(data).encode() if data is not None else None
        query = urllib.request.Request(
            f"http://127.0.0.1:{port}/api/{path}", data=body, method=method,
            headers={"Authorization": "Basic " + auth, "Content-Type": "application/json"},
        )
        try:
            with client.open(query, timeout=10):
                return True
        except urllib.error.HTTPError as error:
            if missing_ok and error.code == 404:
                return False
            raise RuntimeError(f"RabbitMQ management request failed: {method} {path} ({error.code})") from None

    return request


def provision(request, directory, mode):
    for exchange in (EXCHANGE, DEAD_EXCHANGE):
        request("PUT", f"exchanges/{VHOST}/{exchange}",
                {"type": "direct", "durable": True, "auto_delete": False, "internal": False})
    for queue in (QUEUE, DEAD_QUEUE):
        request("PUT", f"queues/{VHOST}/{queue}",
                {"durable": True, "auto_delete": False, "arguments": {"x-queue-type": "quorum"}})
    for exchange, queue in ((EXCHANGE, QUEUE), (DEAD_EXCHANGE, DEAD_QUEUE)):
        request("POST", f"bindings/{VHOST}/e/{exchange}/q/{queue}",
                {"routing_key": ROUTING_KEY, "arguments": {}})
    request("PUT", f"policies/{VHOST}/labsphere-piece-used",
            {"pattern": r"^labsphere\.stock\.piece-used\.v1$", "priority": 10,
             "apply-to": "quorum_queues", "definition": {
                 "delivery-limit": 5, "dead-letter-exchange": DEAD_EXCHANGE,
                 "dead-letter-routing-key": ROUTING_KEY, "dead-letter-strategy": "at-least-once",
                 "overflow": "reject-publish", "max-length": 10000,
                 "delayed-retry-type": "failed", "delayed-retry-min": 1000,
                 "delayed-retry-max": 30000}})

    for domain, write, read in (
            ("maintenance", r"^labsphere\.maintenance\.events$", "^$"),
            ("stock", "^$", r"^labsphere\.stock\.piece-used\.v1$")):
        name = f"svc_{domain}"
        secret_path = directory / f"{domain}_rabbitmq_password"
        if secret_path.is_symlink():
            raise RuntimeError("Refusing a symlink credential path")
        if not secret_path.exists():
            if request("GET", f"users/{name}", missing_ok=True):
                raise RuntimeError(f"Broker user {name} already exists without a managed secret")
            fd = os.open(secret_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as output:
                output.write(secrets.token_urlsafe(32))
        if not secret_path.is_file() or (os.name == "posix" and secret_path.stat().st_uid != os.geteuid()):
            raise RuntimeError("Unexpected credential owner or file type")
        request("PUT", f"users/{name}", {"password": secret_path.read_text().strip(), "tags": ""})
        request("PUT", f"permissions/{VHOST}/{name}",
                {"configure": "^$", "write": write, "read": read})
        if os.name == "posix":
            secret_path.chmod(mode)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--azure", action="store_true", help="Use the prepared VM's private files")
    parser.add_argument("--project", default="labsphere-local", help="Existing local dependency project")
    args = parser.parse_args()
    if args.azure:
        directory, port = AZURE_SECRETS, 15672
    else:
        sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "local"))
        from dev import Project
        project = Project(args.project)
        project.select_docker()
        project.check_marker()
        project.check_owned_resources()
        project.check_config()
        directory = project.secret_dir
        port = int(project.ports["LABSPHERE_LOCAL_RABBITMQ_PORT"])
    if args.azure and (os.geteuid() != 0 or directory.resolve() != directory
                       or directory.stat().st_uid != 0 or directory.stat().st_mode & 0o077):
        raise RuntimeError("Azure requires a private root-owned secrets directory")
    admin_file = directory / "rabbitmq_admin_password"
    if admin_file.is_symlink() or not admin_file.is_file():
        raise RuntimeError("Existing broker admin secret is unavailable")
    if args.azure and (ENABLE_FILE.is_symlink() or ENABLE_FILE.parent.resolve() != ENABLE_FILE.parent):
        raise RuntimeError("Unsafe Azure enable marker path")
    provision(broker(port, admin_file.read_text().strip()),
              directory, 0o444 if args.azure else 0o600)
    if args.azure:
        if ENABLE_FILE.exists():
            if not ENABLE_FILE.is_file() or ENABLE_FILE.read_bytes() != b"enabled\n":
                raise RuntimeError("Unexpected Azure enable marker")
        else:
            with ENABLE_FILE.open("xb") as marker:
                marker.write(b"enabled\n")
    print("PIECE_USED_BROKER_READY")


if __name__ == "__main__":
    os.umask(0o077)
    try:
        main()
    except (RuntimeError, OSError, ValueError) as error:
        # Only fixed messages and HTTP status metadata may be printed.
        print(str(error) if type(error) is RuntimeError else "Broker provisioning failed")
        raise SystemExit(1) from None
