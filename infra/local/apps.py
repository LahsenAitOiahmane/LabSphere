#!/usr/bin/env python3
"""Run the gateway and the six microservices locally, each in its own container.

Needs the dependencies first:  python3 infra/local/dev.py --project labsphere-local-uca up
Then:                          python3 infra/local/apps.py --project labsphere-local-uca up
Only Docker is needed: each image compiles its own service. Data is never deleted.
"""

import argparse
import json
import os
import subprocess
import sys

import dev

sys.path.insert(0, str(dev.REPO / "infra" / "compose" / "rabbitmq"))
import provision_alerts  # noqa: E402
import provision_piece_used  # noqa: E402

SERVICES = ("api-gateway", "equipment-service", "maintenance-service", "calibration-service",
            "stock-service", "document-service", "notification-service")

# The default attestation holds the build time: an unchanged image would get a new identifier.
STABLE_BUILD = {"BUILDX_NO_DEFAULT_ATTESTATIONS": "1"}


class Apps:
    """A Compose project of its own, attached to the dependency project's network."""

    def __init__(self, project):
        self.project = project
        self.name = project.name + "-apps"
        self.documents = project.runtime / "documents"
        self.logs = project.repo / ".labsphere-local" / "logs" / "services"
        self.siem_logs = False

    def environment(self):
        env = self.project.environment()
        env.update(STABLE_BUILD)
        env["LABSPHERE_LOCAL_PROJECT"] = self.project.name
        env["LABSPHERE_LOCAL_DOCUMENTS_DIR"] = str(self.documents.resolve())
        env["LABSPHERE_LOCAL_LOGS_DIR"] = str(self.logs.resolve())
        # Linux bind mounts keep host ownership; Docker Desktop maps it by itself.
        env["LABSPHERE_LOCAL_DOCUMENTS_USER"] = (
            f"{os.getuid()}:{os.getgid()}" if os.name == "posix" else "10001:10001")
        return env

    def command(self, *args):
        extra = ["-f", str(self.project.local / "compose.siem-logs.yaml")] if self.siem_logs else []
        return [self.project.docker, "--context", self.project.context, "compose",
                "--project-name", self.name, "--project-directory", str(self.project.local),
                "--env-file", str(self.project.local / ".env.example"),
                "-f", str(self.project.local / "compose.apps.yaml"), *extra, *args]

    def compose(self, *args, timeout=60):
        return dev.run(self.command(*args), env=self.environment(), timeout=timeout)

    def compose_live(self, *args):
        """Long steps show Docker's own progress; no secret is passed on the command line."""
        result = subprocess.run(self.command(*args), env=self.environment(), check=False)
        dev.require(result.returncode == 0, "Docker Compose failed; see the message above, then "
                    "'apps.py logs <service>'.")

    def run_quiet(self, *args):
        """Same command for scripts that print their own summary."""
        return subprocess.run(self.command(*args), env=self.environment(), check=False,
                              capture_output=True).returncode

    def check_owned(self):
        ids = self.project.docker_call("ps", "--all", "--quiet", "--filter",
                                       f"label=com.docker.compose.project={self.name}").stdout.split()
        for container in ids:
            labels = json.loads(self.project.docker_call(
                "inspect", "--format", "{{json .Config.Labels}}", container).stdout)
            dev.require(all(labels.get(k) == v for k, v in dev.LABELS.items()),
                        "Existing resource is not helper-owned; use another local project name.")

    def prepare_broker(self):
        """Exchanges, queues and one restricted account per service must exist before start."""
        directory = self.project.secret_dir
        admin = (directory / "rabbitmq_admin_password").read_text(encoding="ascii").strip()
        port = int(self.project.ports["LABSPHERE_LOCAL_RABBITMQ_PORT"])
        provision_alerts.provision(provision_piece_used.broker(port, admin), directory)
        # Provisioning leaves 0600; the non-root containers read them like the database secrets.
        for name in dev.APP_AMQP_SECRETS:
            dev.protect_path(directory / name)

    def up(self, build):
        self.project.verify()
        dev.private_directory(self.documents)
        self.prepare_broker()
        if self.siem_logs:
            for service in SERVICES:
                (self.logs / service).mkdir(parents=True, exist_ok=True)
        if build:
            self.compose_live("build")
        self.compose_live("up", "-d", "--wait", "--wait-timeout", "420")
        self.status()
        print("APPS_READY: 7 containers, only the gateway is published on this PC")

    def status(self):
        rows = {row.get("Service"): row for row in
                dev.decode_objects(self.compose("ps", "--all", "--format", "json").stdout)}
        for service in SERVICES:
            row = rows.get(service, {})
            print(f"{service}: {row.get('State', 'absent')}, {row.get('Health') or '-'}")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--project", default="labsphere-local-uca", help="project started by dev.py")
    commands = parser.add_subparsers(dest="command", required=True)
    up = commands.add_parser("up", help="build changed images and start the 7 containers")
    up.add_argument("--no-build", action="store_true", help="reuse existing images")
    up.add_argument("--siem-logs", action="store_true",
                    help="also write log files for the local SIEM (infra/observability)")
    commands.add_parser("build", help="build the 7 images only")
    commands.add_parser("status", help="state of each container")
    logs = commands.add_parser("logs", help="last log lines of one service")
    logs.add_argument("service", choices=SERVICES)
    commands.add_parser("down", help="remove these containers; data is kept")
    args = parser.parse_args(argv)
    try:
        project = dev.Project(args.project)
        project.check_marker()
        project.select_docker()
        apps = Apps(project)
        apps.check_owned()
        if args.command == "up":
            apps.siem_logs = args.siem_logs
            apps.up(build=not args.no_build)
        elif args.command == "build":
            apps.compose_live("build")
        elif args.command == "status":
            apps.status()
        elif args.command == "logs":
            apps.compose_live("logs", "--no-color", "--tail", "200", args.service)
        else:
            apps.compose("down", timeout=180)
            print("Microservice containers stopped; data, secrets and dependencies preserved.")
        return 0
    except FileNotFoundError:
        print("ERROR: start the dependencies first (infra/local/dev.py up).", file=sys.stderr)
        return 1
    except (dev.LocalError, RuntimeError, OSError, ValueError, KeyError) as error:
        known = isinstance(error, dev.LocalError) or type(error) is RuntimeError
        print("ERROR: " + (str(error) if known else "Invalid/unavailable local state."), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
