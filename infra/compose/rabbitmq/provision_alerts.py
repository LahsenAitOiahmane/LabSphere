#!/usr/bin/env python3
"""Local alert transport; retains the already-owned PieceUsed topology and credentials."""
import argparse
import os
from pathlib import Path
import secrets
import sys
from provision_piece_used import broker, provision as provision_piece_used

EVENTS = {
    "maintenance": ("MaintenancePlan.DUE_SOON.v1", "MaintenancePlan.OVERDUE.v1", "Intervention.DECLAREE.v1"),
    "calibration": ("CalibrationPlan.DUE_SOON.v1", "CalibrationPlan.EXPIRED.v1", "NonConformite.OUVERTE.v1"),
    "stock": ("StockSousSeuil.v1", "LotPeremption.SOON.v1", "LotPeremption.EXPIRED.v1"),
}
QUEUE = "labsphere.notification.alerts.v1"
DEAD_EXCHANGE = "labsphere.notification.dead"

def provision(request, directory):
    provision_piece_used(request, directory, 0o600)
    for domain in EVENTS:
        request("PUT", f"exchanges/labsphere/labsphere.{domain}.events",
                {"type": "direct", "durable": True, "auto_delete": False, "internal": False})
    request("PUT", f"exchanges/labsphere/{DEAD_EXCHANGE}",
            {"type": "direct", "durable": True, "auto_delete": False, "internal": False})
    for queue in (QUEUE, QUEUE + ".dead"):
        request("PUT", f"queues/labsphere/{queue}",
                {"durable": True, "auto_delete": False, "arguments": {"x-queue-type": "quorum"}})
    for domain, events in EVENTS.items():
        for event in events:
            request("POST", f"bindings/labsphere/e/labsphere.{domain}.events/q/{QUEUE}",
                    {"routing_key": event, "arguments": {}})
    request("POST", f"bindings/labsphere/e/{DEAD_EXCHANGE}/q/{QUEUE}.dead",
            {"routing_key": "rejected", "arguments": {}})
    request("PUT", "policies/labsphere/labsphere-alert-events", {
        "pattern": r"^labsphere\.notification\.alerts\.v1$", "priority": 10, "apply-to": "quorum_queues",
        "definition": {"delivery-limit": 5, "dead-letter-exchange": DEAD_EXCHANGE,
                       "dead-letter-routing-key": "rejected", "dead-letter-strategy": "at-least-once",
                       "overflow": "reject-publish", "max-length": 10000,
                       "delayed-retry-type": "failed", "delayed-retry-min": 1000, "delayed-retry-max": 30000}})
    for domain in ("maintenance", "calibration", "stock", "notification"):
        path = directory / f"{domain}_rabbitmq_password"
        if path.is_symlink():
            raise RuntimeError("Refusing a symlink credential")
        if not path.exists():
            if request("GET", f"users/svc_{domain}", missing_ok=True):
                raise RuntimeError("An unmanaged broker user already exists")
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as output:
                output.write(secrets.token_urlsafe(32))
        if not path.is_file():
            raise RuntimeError("Invalid broker credential file")
        request("PUT", f"users/svc_{domain}", {"password": path.read_text().strip(), "tags": ""})
        write = "^$" if domain == "notification" else rf"^labsphere\.{domain}\.events$"
        read = rf"^{QUEUE.replace('.', chr(92)+'.')}$" if domain == "notification" else (
            r"^labsphere\.stock\.piece-used\.v1$" if domain == "stock" else "^$")
        request("PUT", f"permissions/labsphere/svc_{domain}",
                {"configure": "^$", "write": write, "read": read})
        if os.name == "posix":
            path.chmod(0o600)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", default="labsphere-local-uca")
    args = parser.parse_args()
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "local"))
    from dev import Project
    project = Project(args.project)
    project.select_docker()
    project.check_marker()
    project.check_owned_resources()
    project.check_config()
    directory = project.secret_dir
    admin = directory / "rabbitmq_admin_password"
    if admin.is_symlink() or not admin.is_file():
        raise RuntimeError("Existing managed broker admin secret is unavailable")
    provision(broker(int(project.ports["LABSPHERE_LOCAL_RABBITMQ_PORT"]), admin.read_text().strip()), directory)
    print("ALERT_EVENTS_BROKER_READY")

if __name__ == "__main__":
    os.umask(0o077)
    try:
        main()
    except (RuntimeError, OSError, ValueError) as error:
        print(str(error) if type(error) is RuntimeError else "Alert topology preparation failed")
        raise SystemExit(1) from None
