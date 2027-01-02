#!/usr/bin/env python3
"""Encrypted local backup of the databases, Keycloak and the documents, with a real restore drill.

    py -3 infra/security/backup.py create
    py -3 infra/security/backup.py verify [--archive <file>]

The live stack is only read. The drill restores into throw-away containers, compares every
table and every document, then signs in to a Keycloak started on the restored database.
"""

import argparse
import contextlib
import datetime
import hashlib
import hmac
import io
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tarfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "local"))
from dev import LocalError, Project, create_or_check_secret, private_directory, require  # noqa: E402

DATABASES = ("cac", "keycloak")
LIMIT = 1024 ** 3
TABLES = ("SELECT format('SELECT %L, count(*) FROM %I.%I', schemaname || '.' || tablename, schemaname, tablename)"
          " FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1")
VERSIONS = "SELECT storage_key, sha256 FROM document.versions ORDER BY 1"
CIPHER = ("openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-iter", "600000", "-pass", "env:BACKUP_KEY")


class Store:
    def __init__(self, project):
        self.project = project
        self.directory = project.runtime / "backups"
        self.key_file = project.runtime / "backup-key"
        model = project.check_config()
        self.postgres_image = model["services"]["postgres"]["image"]
        self.keycloak_image = model["services"]["keycloak"]["image"]

    def key(self):
        create_or_check_secret(self.key_file)
        return self.key_file.read_text(encoding="ascii").strip()

    def docker(self, *args, data=None, env=None, timeout=300, check=True):
        result = subprocess.run([self.project.docker, "--context", self.project.context, *args], input=data,
                                capture_output=True, timeout=timeout, check=False, env={**os.environ, **(env or {})})
        # Errors are summarized without their output, which could quote database content.
        require(not check or result.returncode == 0, f"docker {args[0]} {args[-1][:40]!r} failed.")
        return result.stdout

    def psql(self, container, database, query):
        return self.docker("exec", "-i", container, "psql", "-X", "-U", "postgres", "-d", database,
                           "-v", "ON_ERROR_STOP=1", "-At", data=query.encode()).decode().strip()

    def counts(self, container):
        counted = {}
        for database in DATABASES:
            queries = self.psql(container, database, TABLES + ";").replace("\n", ";\n") + ";"
            for line in self.psql(container, database, queries).splitlines():
                table, number = line.split("|")
                counted[f"{database}.{table}"] = int(number)
        return counted

    def cipher(self, data, *options):
        return self.docker("run", "--rm", "-i", "--network", "none", "-e", "BACKUP_KEY", "--entrypoint",
                           CIPHER[0], self.postgres_image, *CIPHER[1:], *options, data=data,
                           env={"BACKUP_KEY": self.key()})

    def signature(self, data):
        return hmac.new(hashlib.sha256(b"labsphere-backup-mac" + self.key().encode()).digest(),
                        data, hashlib.sha256).hexdigest()

    def create(self):
        self.project.check_owned_resources()
        live = self.project.compose("ps", "--quiet", "postgres").stdout.strip()
        require(bool(live), "PostgreSQL is not running.")
        for _ in range(4):
            before = self.counts(live)
            parts = {f"{name}.dump": self.docker("exec", live, "pg_dump", "-U", "postgres", "-Fc", name)
                     for name in DATABASES}
            parts["globals.sql"] = self.docker("exec", live, "pg_dumpall", "-U", "postgres", "--globals-only")
            if self.counts(live) == before:
                break
        else:
            raise LocalError("The application was writing during the backup: try again.")
        # Documents are immutable, so copying them after the database never misses one.
        for path in sorted((self.project.runtime / "documents").iterdir()):
            require(path.is_file() and not path.is_symlink(), "Unexpected entry in the documents folder.")
            parts["documents/" + path.name] = path.read_bytes()
        parts["tables.json"] = json.dumps(before).encode()
        require(sum(map(len, parts.values())) < LIMIT, "More than 1 GB: use a streaming tool instead.")
        plain = io.BytesIO()
        with tarfile.open(fileobj=plain, mode="w") as archive:
            for name, content in parts.items():
                info = tarfile.TarInfo(name)
                info.size = len(content)
                archive.addfile(info, io.BytesIO(content))
        encrypted = self.cipher(plain.getvalue(), "-salt")
        private_directory(self.directory)
        target = self.directory / f"{datetime.datetime.now(datetime.timezone.utc):%Y%m%dT%H%M%SZ}.tar.enc"
        with target.open("xb") as handle:
            handle.write(encrypted)
        target.with_suffix(".hmac").write_text(self.signature(encrypted) + "\n", encoding="ascii")
        print(f"    sauvegarde chiffrée : {target} ({len(encrypted) // 1024} Ko)")
        return target

    def open(self, archive):
        encrypted = archive.read_bytes()
        expected = archive.with_suffix(".hmac").read_text(encoding="ascii").strip()
        require(hmac.compare_digest(expected, self.signature(encrypted)), "The backup was modified or the key is wrong.")
        with tarfile.open(fileobj=io.BytesIO(self.cipher(encrypted, "-d"))) as content:
            return {member.name: content.extractfile(member).read() for member in content.getmembers()}

    @contextlib.contextmanager
    def container(self, name, *args, env):
        try:
            self.docker("run", "--detach", "--name", name, "--label", "labsphere.restore-drill=true", *args,
                        env=env)
            yield name
        finally:
            # --volumes only removes the anonymous volume of this throw-away container.
            self.docker("rm", "--force", "--volumes", name, check=False)

    def wait(self, label, command, seconds):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            if self.docker(*command, check=False).strip():
                return
            time.sleep(2)
        raise LocalError(f"Restore drill: {label} did not start.")

    def verify(self, archive):
        began = time.monotonic()
        parts = self.open(archive)
        network = "labsphere-restore-" + secrets.token_hex(4)
        # Internal network: the restored copy is unreachable from this PC and from outside.
        self.docker("network", "create", "--internal", "--label", "labsphere.restore-drill=true", network)
        try:
            with self.container(network + "-db", "--network", network, "--network-alias", "postgres", "-e",
                                "POSTGRES_PASSWORD", "--tmpfs", "/var/lib/postgresql/data:size=1g",
                                "-e", "POSTGRES_INITDB_ARGS=--auth-host=scram-sha-256",
                                self.postgres_image, env={"POSTGRES_PASSWORD": secrets.token_hex(24)}) as database:
                tables, documents = self.restore(database, parts)
                realm = self.keycloak(network, database)
        finally:
            self.docker("network", "rm", network, check=False)
        return (f"{tables} tables et {documents} documents identiques, Keycloak redémarré ({realm} comptes), "
                f"restauration en {time.monotonic() - began:.0f} s")

    def restore(self, database, parts):
        # The image starts a temporary server first; only the final one listens on TCP.
        self.wait("PostgreSQL", ("exec", database, "sh", "-c",
                                 "pg_isready -q -h 127.0.0.1 -U postgres && echo ready"), 60)
        roles = "\n".join(line for line in parts["globals.sql"].decode().splitlines()
                          if not line.startswith(("CREATE ROLE postgres;", "ALTER ROLE postgres WITH")))
        self.psql(database, "postgres", roles)
        for name in DATABASES:
            self.docker("exec", "-i", database, "pg_restore", "-U", "postgres", "--exit-on-error", "--create",
                        "-d", "postgres", data=parts[f"{name}.dump"])
        expected = json.loads(parts["tables.json"])
        restored = self.counts(database)
        different = [name for name in expected.keys() | restored.keys() if expected.get(name) != restored.get(name)]
        require(len(expected) > 50 and not different, f"Different tables after restore: {sorted(different)[:5]}")
        versions = [line.split("|") for line in self.psql(database, "cac", VERSIONS + ";").splitlines()]
        for key, digest in versions:
            content = parts.get("documents/" + key)
            require(content is not None and hashlib.sha256(content).hexdigest() == digest,
                    f"Document {key} is missing or altered in the backup.")
        return len(expected), len(versions)

    def keycloak(self, network, database):
        secret_dir = self.project.secret_dir
        env = {"KC_DB_PASSWORD": (secret_dir / "keycloak_db_password").read_text().strip(),
               "KC_CLI_PASSWORD": (secret_dir / "keycloak_admin_password").read_text().strip()}
        with self.container(network + "-keycloak", "--network", network, "-e", "KC_DB=postgres", "-e",
                            "KC_DB_URL=jdbc:postgresql://postgres:5432/keycloak", "-e", "KC_DB_USERNAME=keycloak",
                            "-e", "KC_DB_PASSWORD", "-e", "KC_CLI_PASSWORD", "-e", "KC_HEALTH_ENABLED=true",
                            self.keycloak_image, "start-dev", env=env) as keycloak:
            kcadm = "/opt/keycloak/bin/kcadm.sh"
            # The original administrator password must work on the restored copy.
            self.wait("Keycloak", ("exec", keycloak, "bash", "-c",
                                   f"{kcadm} config credentials --server http://127.0.0.1:8080 --realm master"
                                   " --user local-admin >/dev/null 2>&1 && echo ready"), 180)
            users = int(self.docker("exec", keycloak, kcadm, "get", "realms/cac/users/count").decode().strip())
        stored = int(self.psql(database, "keycloak", "SELECT count(*) FROM user_entity WHERE realm_id ="
                               " (SELECT id FROM realm WHERE name = 'cac') AND service_account_client_link IS NULL;"))
        require(users == stored > 0, "The restored Keycloak does not see its accounts.")
        return users


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--project", default="labsphere-local-uca")
    parser.add_argument("command", choices=("create", "verify"))
    parser.add_argument("--archive", type=Path, help="default: the most recent backup")
    args = parser.parse_args()
    try:
        project = Project(args.project)
        project.check_marker()
        project.select_docker()
        store = Store(project)
        if args.command == "create":
            store.create()
        else:
            archive = args.archive or max(store.directory.glob("*.tar.enc"), default=None)
            require(archive is not None, "No backup yet: run create first.")
            print("BACKUP_RESTORE_PASSED: " + store.verify(archive))
    except (LocalError, OSError, ValueError, subprocess.TimeoutExpired) as error:
        print(error if isinstance(error, LocalError) else type(error).__name__, file=sys.stderr)
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
