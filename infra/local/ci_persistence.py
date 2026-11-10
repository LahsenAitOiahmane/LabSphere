#!/usr/bin/env python3
"""CI-only synthetic persistence probe. Never runs against the VM or normal laptop project."""

import argparse
import hashlib
import os
import re
import secrets
import sys

import dev


def check_ci_scope(project):
    dev.require(os.environ.get("GITHUB_ACTIONS") == "true"
                and re.fullmatch(r"labsphere-local-ci-[0-9]+-[0-9]+", project) is not None,
                "Persistence probe is restricted to an explicitly named disposable GitHub CI project.")


def fingerprints(project):
    return {name: hashlib.sha256((project.secret_dir / name).read_bytes()).digest()
            for name in dev.SECRET_NAMES + dev.APP_AMQP_SECRETS}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    args = parser.parse_args(argv)
    try:
        check_ci_scope(args.project)
        project = dev.Project(args.project)
        project.select_docker()
        project.check_owned_resources()
        project.check_config()
        before = fingerprints(project)
        dev.require(project.sql("cac", "SELECT count(*) FROM pg_namespace WHERE nspname='local_bootstrap_ci';") == "0",
                    "CI probe schema already exists; refusing to overwrite any data.")
        marker = secrets.token_hex(32)  # Synthetic non-secret data; not logged.
        project.sql("cac", "CREATE SCHEMA local_bootstrap_ci; "
                    "CREATE TABLE local_bootstrap_ci.marker (value text NOT NULL); "
                    f"INSERT INTO local_bootstrap_ci.marker VALUES ('{marker}');")
        dev.require(dev.main(["--project", args.project, "down"]) == 0, "CI stop failed.")
        dev.require(dev.main(["--project", args.project, "up"]) == 0, "CI restart/verification failed.")
        dev.require(project.sql("cac", "SELECT value FROM local_bootstrap_ci.marker;") == marker,
                    "Synthetic PostgreSQL data did not survive container recreation.")
        dev.require(fingerprints(project) == before, "Local credentials changed across recreation.")
        # No DROP/reset: the synthetic schema lives only until disposable-runner teardown.
        print("LOCAL_PERSISTENCE_VERIFIED: synthetic database row and all credentials retained")
        return 0
    except (dev.LocalError, OSError, ValueError, KeyError, TypeError) as exc:
        print("ERROR: " + (str(exc) if isinstance(exc, dev.LocalError)
                           else "CI persistence check failed; no sensitive output logged."), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
