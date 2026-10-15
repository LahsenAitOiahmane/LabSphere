"""Offline policy tests; real engine fixtures are a separate explicit CI step."""

from contextlib import redirect_stderr
import copy
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import run_sast as sast


class SastTests(unittest.TestCase):
    def report(self):
        return {"version": sast.VERSION, "errors": [], "paths": {"scanned": ["target_00000.java"]}, "results": []}

    def validate(self, report, code=0):
        return sast.validate_report(report, code, {"target_00000.java": "backend/demo/src/main/java/Demo.java"})

    def test_complete_clean_report_passes(self):
        result = self.validate(self.report())
        self.assertEqual(result["status"], "pass")
        self.assertEqual(result["scanned_count"], 1)

    def test_findings_fail_and_sensitive_fields_are_discarded(self):
        report = self.report()
        report["results"] = [{"check_id": "labsphere.java.runtime-exec", "path": "target_00000.java",
                              "start": {"line": 4}, "extra": {"severity": "ERROR", "lines": "PRIVATE_SOURCE_FIXTURE",
                              "message": "PRIVATE_SOURCE_FIXTURE", "metavars": {"VALUE": "PRIVATE_SOURCE_FIXTURE"}}}]
        result = self.validate(report, 1)
        self.assertEqual(result["status"], "fail")
        self.assertNotIn("PRIVATE_SOURCE_FIXTURE", json.dumps(result))
        self.assertEqual(set(result["findings"][0]), {"rule_id", "path", "line", "priority"})

    def test_error_partial_scan_wrong_version_exit_and_skipped_rule_fail(self):
        mutations = [
            {"version": "unexpected"}, {"errors": [{"type": "ParseError", "message": "PRIVATE_SOURCE_FIXTURE"}]},
            {"skipped_rules": ["some-rule"]}, {"paths": {"scanned": []}},
            {"paths": {"scanned": ["target_00000.java", "target_00000.java"]}},
            {"paths": {"scanned": ["target_00001.java"]}},
        ]
        for values in mutations:
            report = self.report()
            report.update(values)
            with self.assertRaises(sast.SastError):
                self.validate(report)
        with self.assertRaises(sast.SastError):
            self.validate(self.report(), 2)

    def test_invalid_suppressed_or_nonblocking_finding_fails(self):
        finding = {"check_id": "labsphere.java.runtime-exec", "path": "target_00000.java",
                   "start": {"line": 4}, "extra": {"severity": "ERROR"}}
        for change in ({"check_id": "unknown"}, {"path": "../../private"}, {"start": {"line": 0}},
                       {"extra": {"severity": "WARNING"}}, {"extra": {"severity": "ERROR", "is_ignored": True}}):
            report = self.report()
            changed = copy.deepcopy(finding)
            changed.update(change)
            report["results"] = [changed]
            with self.assertRaises(sast.SastError):
                self.validate(report, 1)

    def test_source_scope_includes_tests_not_generated_vendor_or_credentials(self):
        for path in ("backend/api-gateway/src/main/java/A.java", "backend/demo/src/test/java/T.java",
                     "frontend/src/App.tsx", "frontend/src/App.test.tsx", "frontend/src/a.js"):
            self.assertTrue(sast.eligible(path))
        for path in ("backend/demo/target/A.java", "frontend/node_modules/a.js", "infra/local/dev.py",
                     ".labsphere-local/secrets/password", "build-config/security/fixtures/positive.java"):
            self.assertFalse(sast.eligible(path))

    def test_no_remote_engine_env_and_no_global_context_change(self):
        with patch.dict(os.environ, {"DOCKER_HOST": "tcp://remote.invalid:2375"}):
            with self.assertRaises(sast.SastError):
                sast.local_docker()

    def test_remote_context_is_rejected(self):
        responses = [subprocess.CompletedProcess([], 0, "remote\n", ""),
                     subprocess.CompletedProcess([], 0, json.dumps([{"Endpoints": {"docker": {"Host": "ssh://remote.invalid"}}}]), "")]
        with patch.dict(os.environ, {"DOCKER_HOST": ""}), patch.object(sast.shutil, "which", return_value="docker"), \
                patch.object(sast, "command", side_effect=responses) as calls:
            with self.assertRaises(sast.SastError):
                sast.local_docker()
            self.assertEqual(calls.call_count, 2)

    def test_container_is_offline_non_root_and_has_only_input_mount(self):
        args = sast.container_args(["docker", "--context", "default"], Path("fixture"), "run-name", "run-id", ["target_00000.java"])
        for flag, expected in (("--network", "none"), ("--user", "65532:65532"), ("--cap-drop", "ALL"),
                               ("--pull=never", None), ("--metrics", "off"), ("--optimizations", "none")):
            self.assertIn(flag, args)
            if expected:
                self.assertEqual(args[args.index(flag) + 1], expected)
        for flag in ("--read-only", "--strict", "--error", "--oss-only", "--disable-nosem", "--disable-version-check"):
            self.assertIn(flag, args)
        self.assertEqual(args.count("--volume"), 1)
        self.assertTrue(args[args.index("--volume") + 1].endswith(":/src:ro"))
        self.assertFalse(any("docker.sock" in arg or "SEMGREP_APP_TOKEN" in arg for arg in args))
        self.assertIn("HOME=/tmp", args)
        self.assertIn("SEMGREP_LOG_FILE=/tmp/semgrep.log", args)

    def test_path_escape_symlink_and_hardlink_rejected(self):
        with tempfile.TemporaryDirectory(prefix="labsphere-sast-test-") as temp:
            root = Path(temp)
            for name in ("../outside", "/absolute", "bad\nname", "back\\slash"):
                with self.assertRaises(sast.SastError):
                    sast.checked_file(root, name)
            with patch.object(Path, "is_symlink", return_value=True):
                with self.assertRaises(sast.SastError):
                    sast.checked_file(root, "fixture")
            original = root / "original"
            original.write_text("synthetic", encoding="utf-8")
            os.link(original, root / "linked")
            with self.assertRaises(sast.SastError):
                sast.checked_file(root, "original")

    def test_inventory_rejects_untracked_missing_empty_binary_oversize_source(self):
        java = "backend/demo/src/main/java/Demo.java"
        ts = "frontend/src/main.ts"
        with tempfile.TemporaryDirectory(prefix="labsphere-sast-test-") as temporary:
            root = Path(temporary)
            for path in (java, ts):
                (root / path).parent.mkdir(parents=True, exist_ok=True)
                (root / path).write_text("// synthetic source\n", encoding="utf-8")
            tracked = subprocess.CompletedProcess([], 0, java + "\0" + ts + "\0", "")
            none = subprocess.CompletedProcess([], 0, "", "")
            untracked = subprocess.CompletedProcess([], 0, "frontend/src/new.ts\0", "")
            with patch.object(sast, "command", side_effect=[tracked, untracked]):
                with self.assertRaises(sast.SastError):
                    sast.source_inventory(root)
            with patch.object(sast, "command", side_effect=[tracked, none]):
                self.assertEqual(sast.source_inventory(root), sorted([java, ts]))
            for content in (b"", b"a\0b", b"x" * (sast.MAX_BYTES + 1)):
                (root / java).write_bytes(content)
                with patch.object(sast, "command", side_effect=[tracked, none]):
                    with self.assertRaises(sast.SastError):
                        sast.source_inventory(root)
            (root / java).unlink()
            with patch.object(sast, "command", side_effect=[tracked, none]):
                with self.assertRaises(sast.SastError):
                    sast.source_inventory(root)

    def test_local_rules_have_all_ids_no_remote_options_and_fixed_priority(self):
        data, digest = sast.load_rules(sast.ROOT)
        self.assertEqual(len(digest), 64)
        self.assertEqual(len(json.loads(data)["rules"]), 15)
        for change in ("missing", "duplicate", "lower-priority", "remote-options"):
            rules = json.loads(data)
            if change == "missing":
                rules["rules"].pop()
            elif change == "duplicate":
                rules["rules"].append(rules["rules"][0])
            elif change == "lower-priority":
                rules["rules"][0]["severity"] = "WARNING"
            else:
                rules["rules"][0]["validators"] = [{"http": "https://remote.invalid"}]
            with patch.object(Path, "read_bytes", return_value=json.dumps(rules).encode()):
                with self.assertRaises(sast.SastError):
                    sast.load_rules(sast.ROOT)

    def test_stderr_does_not_echo_arbitrary_exception_or_scanner_output(self):
        stream = io.StringIO()
        with patch.object(sast, "load_rules", side_effect=ValueError("PRIVATE_SOURCE_FIXTURE")), redirect_stderr(stream):
            self.assertEqual(sast.main(["scan"]), 1)
        self.assertNotIn("PRIVATE_SOURCE_FIXTURE", stream.getvalue())

    def test_target_paths_normalize_only_known_snapshot_names(self):
        self.assertEqual(sast.target_name("/src/target_00000.java"), "target_00000.java")
        self.assertEqual(sast.target_name("./target_00000.tsx"), "target_00000.tsx")
        for path in ("/root/private", "../target_00000.java", "target_00000.py", "target_0.java"):
            with self.assertRaises(sast.SastError):
                sast.target_name(path)


if __name__ == "__main__":
    unittest.main()
