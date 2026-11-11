"""Offline controller policy/rollback tests. No token, VM or Docker required."""

from copy import deepcopy
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import delivery as d

SHA = "a" * 40
OLD = "b" * 40
IMAGE = "sha256:" + "c" * 64


def run(**values):
    record = {"id": 100, "workflow_id": d.WORKFLOW_ID, "head_sha": SHA,
              "head_branch": "main", "head_repository": {"id": d.REPOSITORY_ID},
              "event": "push", "status": "completed", "conclusion": "success", "run_attempt": 1}
    record.update(values)
    return record


def images():
    return {name: IMAGE for name in list(d.MODULES) + ["frontend"]}


class ApprovalTest(unittest.TestCase):
    def test_only_exact_main_push_workflow_and_repository(self):
        self.assertEqual(d.approved_run([run()], SHA)["id"], 100)
        for changes in ({"event": "pull_request"}, {"event": "workflow_dispatch"},
                        {"head_branch": "lahsen"}, {"head_sha": OLD}, {"workflow_id": 1},
                        {"head_repository": {"id": 1}}, {"head_repository": None}):
            with self.subTest(changes=changes):
                self.assertIsNone(d.approved_run([run(**changes)], SHA))

    def test_never_fall_back_to_old_success_after_failure_or_pending_retry(self):
        for changes in ({"conclusion": "failure"}, {"conclusion": "cancelled"},
                        {"status": "in_progress", "conclusion": None}, {"conclusion": "skipped"}):
            with self.subTest(changes=changes):
                self.assertIsNone(d.approved_run([run(id=99), run(**changes)], SHA))

    def test_invalid_sha_and_attempt_fail(self):
        for sha in ("main", "-option", "../path", "a" * 39, "A" * 40, None):
            with self.subTest(sha=sha), self.assertRaises(d.DeliveryError):
                d.approved_run([], sha)
        with self.assertRaises(d.DeliveryError):
            d.approved_run([run(run_attempt=0)], SHA)

    def test_all_four_jobs_must_be_successful(self):
        payload = {"jobs": [{"name": n, "status": "completed", "conclusion": "success"} for n in d.CHECKS], "total_count": 4}
        d.verify_jobs(payload)
        for conclusion in ("failure", "skipped", "cancelled", None):
            candidate = deepcopy(payload)
            candidate["jobs"][0]["conclusion"] = conclusion
            with self.subTest(conclusion=conclusion), self.assertRaises(d.DeliveryError):
                d.verify_jobs(candidate)
        for candidate in ({"jobs": [], "total_count": 0},
                          {"jobs": payload["jobs"], "total_count": 5},
                          {"jobs": payload["jobs"] + [payload["jobs"][0]], "total_count": 5}):
            with self.assertRaises(d.DeliveryError):
                d.verify_jobs(candidate)


class ManifestTest(unittest.TestCase):
    def test_gateway_routes_to_the_domain_containers(self):
        result = d.manifest(images())
        gateway = result["services"]["api-gateway"]["environment"]
        for domain in ("equipment", "maintenance", "calibration", "stock", "document", "notification"):
            self.assertEqual(gateway[f"{domain.upper()}_SERVICE_URL"], f"http://{domain}-service:8080")

    def test_database_backed_services_get_only_their_own_database_secret(self):
        result = d.manifest(images())
        database_domains = {"equipment", "maintenance", "calibration", "stock", "document",
                            "notification"}
        self.assertEqual(set(result["secrets"]), {f"{domain}_db_password" for domain in database_domains})
        for name, service in result["services"].items():
            domain = name.removesuffix("-service")
            if domain not in database_domains:
                self.assertNotIn("secrets", service)
                continue
            prefix = domain.upper()
            secret = f"{domain}_db_password"
            env = service["environment"]
            self.assertEqual(service["secrets"], [secret])
            self.assertEqual(result["secrets"][secret]["file"], f"/srv/labsphere/config/secrets/{secret}")
            self.assertEqual(env[f"{prefix}_DB_USER"], f"svc_{domain}")
            self.assertEqual(env[f"{prefix}_SECRETS_DIR"], "/run/secrets/")
            self.assertEqual(env[f"{prefix}_DB_URL"], f"jdbc:postgresql://postgres:5432/cac?currentSchema={domain}")
            if domain in {"maintenance", "calibration", "document"}:
                self.assertEqual(env["EQUIPMENT_SERVICE_URL"], "http://equipment-service:8080")
            else:
                self.assertNotIn("EQUIPMENT_SERVICE_URL", env)

    def test_document_service_uses_blob_storage_with_managed_identity_only(self):
        env = d.manifest(images())["services"]["document-service"]["environment"]
        self.assertEqual(env["DOCUMENT_STORAGE"], "azure")
        self.assertEqual(env["DOCUMENT_BLOB_ENDPOINT"], "https://stlabspheredev01.blob.core.windows.net")
        self.assertEqual(env["DOCUMENT_BLOB_CONTAINER"], "documents")
        for name, service in d.manifest(images())["services"].items():
            for key, value in service.get("environment", {}).items():
                with self.subTest(service=name, key=key):
                    self.assertNotRegex(key, "(?i)account_?key|sas|connection_?string")
                    self.assertNotRegex(str(value), "(?i)AccountKey=|SharedAccessSignature|sig=")

    def test_notification_service_sends_no_email_until_smtp_is_reviewed(self):
        env = d.manifest(images())["services"]["notification-service"]["environment"]
        self.assertEqual(env["NOTIFICATION_MAIL_ENABLED"], "false")
        self.assertFalse(any(key.startswith("SPRING_MAIL") for key in env))

    def test_runtime_is_private_bounded_and_has_no_host_credentials_or_socket(self):
        result = d.manifest(images())
        self.assertEqual(len(result["services"]), 8)
        self.assertEqual(result["networks"]["data"], {"external": True, "name": "labsphere-dev-data"})
        for network in ("web", "access"):
            self.assertFalse(result["networks"][network].get("internal", False))
            self.assertEqual(result["networks"][network]["driver_opts"][
                "com.docker.network.bridge.host_binding_ipv4"], "127.0.0.1")
        for name, service in result["services"].items():
            with self.subTest(service=name):
                self.assertTrue(service["read_only"])
                self.assertEqual(service["cap_drop"], ["ALL"])
                self.assertNotIn("volumes", service)
                self.assertNotIn("privileged", service)
                self.assertNotIn("network_mode", service)
                self.assertEqual(service["pull_policy"], "never")
                self.assertTrue(service["ports"][0].startswith("127.0.0.1:"))
                self.assertIn("healthcheck", service)
                self.assertIn("mem_limit", service)
                self.assertEqual(service["networks"], ["web"] if name == "frontend" else ["access", "data"])
        self.assertNotIn("postgres", result["services"])

    def test_no_mutable_tag_missing_image_or_unapproved_service(self):
        for candidate in ({}, {**images(), "frontend": "nginx:latest"}, {**images(), "extra": IMAGE}):
            with self.assertRaises(d.DeliveryError):
                d.manifest(candidate)

    def test_issuer_and_internal_jwks_remain_distinct(self):
        for name, service in d.manifest(images())["services"].items():
            if name != "frontend":
                self.assertEqual(service["environment"]["OIDC_ISSUER_URI"], "http://localhost:8081/realms/cac")
                self.assertIn("keycloak:8080", service["environment"]["OIDC_JWK_SET_URI"])


class ScannerTest(unittest.TestCase):
    def test_bounded_scanner_retains_evidence_and_cleans_only_its_archive(self):
        for fail in (False, True):
            with self.subTest(fail=fail), tempfile.TemporaryDirectory() as directory:
                release = Path(directory)
                cache = release / "cache"
                cache.mkdir()
                sentinel = cache / "keep"
                sentinel.write_text("retained")

                def fake_command(arguments, **kwargs):
                    if arguments[:3] == ["docker", "image", "save"]:
                        Path(arguments[4]).write_bytes(b"disposable image fixture")
                    else:
                        self.assertIn("--memory=2g", arguments)
                        self.assertIn("/tmp:rw,size=128m,mode=1777", arguments)
                        self.assertEqual(arguments[arguments.index("--env") + 1], "TMPDIR=/cache")
                        self.assertIn("--read-only", arguments)
                        self.assertNotIn("--ignore-unfixed", arguments)
                        self.assertIn("HIGH,CRITICAL", arguments)
                        kwargs["output"].write(b"synthetic scanner evidence")
                        if fail:
                            raise d.DeliveryError("synthetic scan failure")
                    return ""

                with patch.object(d, "command", side_effect=fake_command):
                    if fail:
                        with self.assertRaises(d.DeliveryError):
                            d.scan_image(IMAGE, release, cache)
                    else:
                        d.scan_image(IMAGE, release, cache)
                self.assertFalse((release / "scan-image.tar").exists())
                self.assertEqual(sentinel.read_text(), "retained")
                prefix = IMAGE.replace(":", "-")
                self.assertEqual((release / (prefix + "-scan.log")).read_bytes(),
                                 b"synthetic scanner evidence")
                self.assertEqual((release / (prefix + "-scan.json")).exists(), not fail)


class CommandTest(unittest.TestCase):
    def test_timeout_and_start_failure_are_safe_delivery_errors(self):
        for failure in (subprocess.TimeoutExpired(["fixture"], 1), OSError("fixture")):
            with self.subTest(failure=type(failure).__name__), patch.object(
                d.subprocess, "run", side_effect=failure
            ), self.assertRaises(d.DeliveryError) as error:
                d.command(["fixture"])
            self.assertNotIn("fixture", str(error.exception))


class ArchiveTest(unittest.TestCase):
    def archive(self, directory, name="backend/file.txt", kind=tarfile.REGTYPE, duplicates=False):
        path = Path(directory) / "source.tar"
        with tarfile.open(path, "w") as archive:
            entry = tarfile.TarInfo(name)
            entry.type = kind
            entry.linkname = "../../outside"
            entry.size = 4 if kind == tarfile.REGTYPE else 0
            archive.addfile(entry, io.BytesIO(b"safe") if entry.size else None)
            if duplicates:
                archive.addfile(entry, io.BytesIO(b"safe"))
        return path

    def test_regular_archive_extracts(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "out"
            target.mkdir()
            d.extract_source(self.archive(directory), target)
            self.assertEqual((target / "backend/file.txt").read_text(), "safe")

    def test_rejects_escape_links_special_and_duplicate_members(self):
        for name, kind, duplicate in (("../escape", tarfile.REGTYPE, False),
                                       ("/absolute", tarfile.REGTYPE, False),
                                       (".git/config", tarfile.REGTYPE, False),
                                       ("C:/escape", tarfile.REGTYPE, False),
                                       ("a\\b", tarfile.REGTYPE, False),
                                       ("link", tarfile.SYMTYPE, False),
                                       ("link", tarfile.LNKTYPE, False),
                                       ("device", tarfile.CHRTYPE, False),
                                       ("same", tarfile.REGTYPE, True)):
            with self.subTest(name=name, kind=kind), tempfile.TemporaryDirectory() as directory:
                target = Path(directory) / "out"
                target.mkdir()
                with self.assertRaises(d.DeliveryError):
                    d.extract_source(self.archive(directory, name, kind, duplicate), target)
                self.assertEqual(list(target.iterdir()), [])


class RollbackTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.state = Path(self.temp.name)
        self.release = self.state / SHA
        self.release.mkdir()

    def test_success_commits_new_state_after_health(self):
        with patch.object(d, "compose") as compose, patch.object(d, "command", return_value=""):
            d.deploy(images(), self.release, self.state)
        self.assertEqual(json.loads((self.state / "current.json").read_text())["sha"], SHA)
        self.assertIn("--wait", compose.call_args_list[-1].args)

    def test_failed_candidate_restores_previous_and_preserves_current_record(self):
        record = {"sha": OLD, "images": images()}
        (self.state / "current.json").write_text(json.dumps(record))
        with patch.object(d, "compose", side_effect=[None, d.DeliveryError("health failed"), None]) as compose:
            with self.assertRaises(d.DeliveryError):
                d.deploy(images(), self.release, self.state)
        self.assertEqual(compose.call_args_list[-1].args[0], self.state / OLD / "compose.json")
        self.assertEqual(json.loads((self.state / "current.json").read_text()), record)

    def test_rollout_subprocess_timeout_also_restores_previous(self):
        record = {"sha": OLD, "images": images()}
        (self.state / "current.json").write_text(json.dumps(record))
        calls = []

        def subprocess_result(arguments, **kwargs):
            calls.append(arguments)
            if len(calls) == 2:
                raise subprocess.TimeoutExpired(arguments, 420)
            return subprocess.CompletedProcess(arguments, 0, stdout=b"", stderr=b"")

        with patch.object(d.subprocess, "run", side_effect=subprocess_result):
            with self.assertRaises(d.DeliveryError):
                d.deploy(images(), self.release, self.state)
        self.assertEqual(len(calls), 3)
        self.assertIn(str(self.state / OLD / "compose.json"), calls[-1])
        self.assertEqual(json.loads((self.state / "current.json").read_text()), record)

    def test_initial_failure_stops_only_our_candidate(self):
        with patch.object(d, "command", return_value=""), patch.object(
            d, "compose", side_effect=[None, d.DeliveryError("unhealthy"), None]
        ) as compose:
            with self.assertRaises(d.DeliveryError):
                d.deploy(images(), self.release, self.state)
        self.assertEqual(compose.call_args_list[-1].args, (self.release / "compose.json", "stop"))
        self.assertFalse((self.state / "current.json").exists())

    def test_unmanaged_existing_project_is_not_overwritten(self):
        with patch.object(d, "command", return_value="existing-container"), patch.object(d, "compose") as compose:
            with self.assertRaises(d.DeliveryError):
                d.deploy(images(), self.release, self.state)
        compose.assert_not_called()


if __name__ == "__main__":
    unittest.main()
