"""Publish ONLY fixed service names/states. No request handling or Docker socket proxy."""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import tempfile

SERVICES = (
    ("frontend", "labsphere-app-frontend-1"),
    ("api-gateway", "labsphere-app-api-gateway-1"),
    ("equipment", "labsphere-app-equipment-service-1"),
    ("maintenance", "labsphere-app-maintenance-service-1"),
    ("calibration", "labsphere-app-calibration-service-1"),
    ("stock", "labsphere-app-stock-service-1"),
    ("document", "labsphere-app-document-service-1"),
    ("notification", "labsphere-app-notification-service-1"),
    ("identity", "labsphere-dev-keycloak-1"),
    ("database", "labsphere-dev-postgres-1"),
    ("messaging", "labsphere-dev-rabbitmq-1"),
    ("cache", "labsphere-dev-redis-1"),
)
STATE_FORMAT = "{{.State.Running}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}"


def service_state(container):
    try:
        result = subprocess.run(
            ["/usr/bin/docker", "inspect", "--format", STATE_FORMAT, container],
            capture_output=True, text=True, timeout=3, check=False,
            env={"PATH": "/usr/bin:/bin", "DOCKER_HOST": "unix:///var/run/docker.sock"},
        )
        if result.returncode != 0:
            return "unknown"
        state = result.stdout.strip()
        if state == "true healthy":
            return "up"
        if state == "true unhealthy" or state.startswith("false "):
            return "down"
    except (OSError, subprocess.TimeoutExpired):
        pass
    return "unknown"


def snapshot():
    services = [{"id": name, "status": service_state(container)}
                for name, container in SERVICES]
    return {"checkedAt": datetime.now(timezone.utc).isoformat(), "services": services}


def publish(data, directory=Path("/run/labsphere-health")):
    # Directory is root-owned, never writable by nginx or an application container.
    descriptor, temporary = tempfile.mkstemp(prefix=".status-", dir=directory)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            json.dump(data, stream, separators=(",", ":"))
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
            os.fchmod(stream.fileno(), 0o644)
        os.replace(temporary, directory / "status.json")
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


if __name__ == "__main__":
    publish(snapshot())
