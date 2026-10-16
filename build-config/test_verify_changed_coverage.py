"""Disposable Git/report fixtures: prove failures, not just the current happy path."""

from contextlib import redirect_stdout, redirect_stderr
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

import verify_changed_coverage as gate


PATH = "backend/demo/src/main/java/com/example/Thing.java"


class CoverageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="labsphere-coverage-")
        self.addCleanup(self.temp.cleanup)
        self.repo = Path(self.temp.name)
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.email", "fixture@example.invalid")
        self.git("config", "user.name", "Coverage fixture")
        self.git("config", "commit.gpgsign", "false")
        self.write("README.md", "Disposable test fixture\n")
        self.base = self.save("base")
        self.write(PATH, "\n".join(f"// source line {n}" for n in range(1, 21)) + "\n")
        self.head = self.save("source")
        self.report({1: True, 2: True, 3: True, 4: True, 5: False})

    def git(self, *args):
        result = subprocess.run(["git", "-C", str(self.repo), *args], capture_output=True,
                                text=True, check=True, timeout=30)
        return result.stdout.strip()

    def write(self, name, content):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")

    def save(self, message):
        self.git("add", "--", "README.md", "backend") if (self.repo / "backend").exists() else self.git("add", "README.md")
        self.git("commit", "-qm", message)
        return self.git("rev-parse", "HEAD")

    def report(self, lines, module="demo", package="com/example", name="Thing.java"):
        root = ET.Element("report", name="fixture")
        pkg = ET.SubElement(root, "package", name=package)
        source = ET.SubElement(pkg, "sourcefile", name=name)
        for nr, covered in lines.items():
            ET.SubElement(source, "line", nr=str(nr), ci=str(int(covered)), mi=str(int(not covered)))
        ET.SubElement(source, "counter", type="LINE", covered=str(sum(lines.values())),
                      missed=str(len(lines) - sum(lines.values())))
        path = f"backend/{module}/target/site/jacoco/jacoco.xml"
        self.write(path, ET.tostring(root, encoding="unicode"))
        return self.repo / path

    def measure(self, lines):
        return gate.evaluate(self.repo, {PATH}, {PATH: set(lines)})

    def test_exactly_eighty_passes_and_seventy_nine_fails(self):
        self.assertEqual(self.measure(range(1, 6))["status"], "pass")
        self.report({nr: nr <= 79 for nr in range(1, 101)})
        self.write(PATH, "\n" * 101)
        self.assertEqual(self.measure(range(1, 101))["status"], "fail")

    def test_healthy_old_code_cannot_mask_uncovered_changed_line(self):
        result = self.measure([5])
        self.assertEqual((result["covered"], result["executable"], result["status"]), (0, 1, "fail"))
        self.assertEqual(result["files"][0]["uncovered_lines"], [5])

    def test_non_executable_change_is_explicitly_not_applicable(self):
        result = self.measure([12])
        self.assertIsNone(result["coverage_percent"])
        self.assertEqual(result["applicability"], "no-changed-executable-lines")

    def test_missing_report_fails_even_without_java_diff(self):
        (self.repo / "backend/demo/target/site/jacoco/jacoco.xml").unlink()
        with self.assertRaisesRegex(gate.CoverageError, "Missing JaCoCo"):
            gate.evaluate(self.repo, {PATH}, {})

    def test_missing_source_mapping_fails(self):
        self.report({}, name="Different.java")
        with self.assertRaisesRegex(gate.CoverageError, "Missing source coverage"):
            self.measure([1])

    def test_unchanged_source_cannot_be_silently_excluded(self):
        self.report({}, name="Different.java")
        with self.assertRaisesRegex(gate.CoverageError, "Missing source coverage"):
            gate.evaluate(self.repo, {PATH}, {})

    def test_malformed_and_entity_xml_fail(self):
        for value in ("<report", '<!DOCTYPE report [<!ENTITY a "x">]><report/>', "<wrong/>"):
            self.write("backend/demo/target/site/jacoco/jacoco.xml", value)
            with self.assertRaises(gate.CoverageError):
                self.measure([1])

    def test_duplicate_invalid_and_incomplete_line_records_fail(self):
        for records in (
            '<line nr="1" ci="1" mi="0"/><line nr="1" ci="0" mi="1"/>',
            '<line nr="0" ci="1" mi="0"/>',
            '<line nr="1" ci="-1" mi="1"/>',
            '<line nr="1" ci="0" mi="0"/>',
            '<counter type="LINE" covered="1" missed="0"/>',
        ):
            self.write("backend/demo/target/site/jacoco/jacoco.xml",
                       '<report><package name="com/example"><sourcefile name="Thing.java">'
                       + records + '</sourcefile></package></report>')
            with self.assertRaises(gate.CoverageError):
                self.measure([1])

    def test_executable_class_cannot_lose_its_line_records(self):
        self.write("backend/demo/target/site/jacoco/jacoco.xml", '<report><package name="com/example">'
                   '<class sourcefilename="Thing.java"><counter type="LINE" covered="1" missed="0"/>'
                   '</class></package></report>')
        with self.assertRaisesRegex(gate.CoverageError, "no source-file"):
            self.measure([1])

    def test_non_executable_interface_identity_is_allowed(self):
        self.write("backend/demo/target/site/jacoco/jacoco.xml", '<report><package name="com/example">'
                   '<class sourcefilename="Thing.java"/></package></report>')
        self.assertEqual(self.measure([1])["executable"], 0)

    def test_executable_class_without_debug_lines_fails(self):
        self.write("backend/demo/target/site/jacoco/jacoco.xml", '<report><package name="com/example">'
                   '<class sourcefilename="Thing.java"><counter type="INSTRUCTION" covered="1" missed="0"/>'
                   '</class></package></report>')
        with self.assertRaisesRegex(gate.CoverageError, "debug line metadata"):
            self.measure([1])

    def test_symlink_input_or_output_rejected_without_privileged_fixture(self):
        with patch.object(Path, "is_symlink", return_value=True):
            with self.assertRaisesRegex(gate.CoverageError, "symlink"):
                gate.safe_path(self.repo, "backend-changed-coverage.json")

    def test_stale_line_beyond_source_fails(self):
        self.report({999: True})
        with self.assertRaisesRegex(gate.CoverageError, "source length"):
            self.measure([1])

    def test_report_traversal_and_duplicate_mapping_fail(self):
        self.report({1: True}, package="../../../../..")
        with self.assertRaises(gate.CoverageError):
            self.measure([1])
        report = self.report({1: True})
        root = ET.parse(report).getroot()
        root.append(root.find("package"))
        report.write_text(ET.tostring(root, encoding="unicode"), encoding="utf-8")
        with self.assertRaises(gate.CoverageError):
            self.measure([1])

    def test_only_exact_current_bootstrap_bodies_are_exempt(self):
        real = Path(__file__).resolve().parent.parent
        for module, (package, name) in gate.BOOTSTRAPS.items():
            path = f"backend/{module}/src/main/java/com/labsphere/{package}/{name}Application.java"
            content = (real / path).read_text(encoding="utf-8")
            self.assertTrue(gate.pure_bootstrap(path, content))
            self.assertFalse(gate.pure_bootstrap(path, content.replace("public static", "public int business() { return 1; } public static")))
            self.assertFalse(gate.pure_bootstrap(path.replace(name, "Business"), content))

    def test_new_application_named_business_class_is_measured(self):
        renamed = PATH.replace("Thing", "BusinessApplication")
        self.write(renamed, "// one line\n")
        self.report({1: False}, name="BusinessApplication.java")
        self.assertEqual(gate.evaluate(self.repo, {renamed}, {renamed: {1}})["status"], "fail")

    def test_bootstrap_with_added_logic_requires_real_report(self):
        path = "backend/equipment-service/src/main/java/com/labsphere/equipment/EquipmentApplication.java"
        real = Path(__file__).resolve().parent.parent
        content = (real / path).read_text(encoding="utf-8")
        self.write(path, content.replace("public static", "public int logic() { return 1; } public static"))
        self.report({}, module="equipment-service")
        with self.assertRaisesRegex(gate.CoverageError, "Missing source coverage"):
            gate.evaluate(self.repo, {path}, {path: {10}})

    def test_parent_exclusions_are_only_explicit_known_bootstraps(self):
        root = ET.parse(Path(__file__).resolve().parent.parent / "pom.xml").getroot()
        ns = {"m": "http://maven.apache.org/POM/4.0.0"}
        allowed = {f"com/labsphere/{package}/{name}Application.class"
                   for package, name in gate.BOOTSTRAPS.values()}
        for plugin in root.findall("m:build/m:plugins/m:plugin", ns):
            if plugin.findtext("m:artifactId", namespaces=ns) == "jacoco-maven-plugin":
                excludes = {node.text for node in plugin.findall("m:configuration/m:excludes/m:exclude", ns)}
                self.assertTrue(excludes <= allowed)

    def test_added_lines_replacements_and_deletions_use_head_numbers(self):
        self.assertEqual(gate.changed_lines(self.repo, self.base, self.head, {PATH})[PATH], set(range(1, 21)))
        self.write(PATH, "// inserted\n" + (self.repo / PATH).read_text(encoding="utf-8"))
        new_head = self.save("insert")
        self.assertEqual(gate.changed_lines(self.repo, self.head, new_head, {PATH})[PATH], {1})
        self.write(PATH, "// replaced\n" + "\n".join(f"// source line {n}" for n in range(2, 21)) + "\n")
        replaced = self.save("replace/delete")
        self.assertEqual(gate.changed_lines(self.repo, new_head, replaced, {PATH})[PATH], {1})

    def test_deleted_file_has_no_new_executable_lines(self):
        (self.repo / PATH).unlink()
        deleted = self.save("delete")
        self.assertEqual(gate.changed_lines(self.repo, self.head, deleted, set()), {})

    def test_dirty_and_untracked_production_source_rejected(self):
        self.write(PATH, "// changed\n")
        with self.assertRaisesRegex(gate.CoverageError, "differ from HEAD"):
            gate.inventory(self.repo, self.head)
        self.write(PATH, "\n".join(f"// source line {n}" for n in range(1, 21)) + "\n")
        self.write(PATH.replace("Thing", "Untracked"), "// new\n")
        with self.assertRaisesRegex(gate.CoverageError, "differ from HEAD"):
            gate.inventory(self.repo, self.head)

    def event(self, name, payload, **environment):
        return gate.comparison(self.repo, {"GITHUB_ACTIONS": "true", "GITHUB_EVENT_NAME": name,
                                          **environment}, event=payload)

    def test_pr_uses_merge_base_not_latest_base_tip(self):
        self.git("switch", "-qc", "base-advanced", self.base)
        self.write("README.md", "Base advanced independently\n")
        tip = self.save("advance")
        self.git("switch", "-q", "main")
        base, head, kind = self.event("pull_request", {"pull_request": {"head": {"sha": self.head}, "base": {"sha": tip}}})
        self.assertEqual((base, head, kind), (self.base, self.head, "pr-merge-base"))

    def test_wrong_checkout_or_baseline_sha_fails(self):
        for base, head in ((self.base, self.base), ("--help", self.head), ("a" * 40, self.head)):
            with self.assertRaises(gate.CoverageError):
                self.event("pull_request", {"pull_request": {"head": {"sha": head}, "base": {"sha": base}}})

    def test_push_and_merge_group_baselines(self):
        payload = {"before": self.base, "after": self.head}
        self.assertEqual(self.event("push", payload)[0], self.base)
        group = {"merge_group": {"base_sha": self.base, "head_sha": self.head}}
        self.assertEqual(self.event("merge_group", group)[0], self.base)

    def test_rewritten_push_is_rejected(self):
        self.git("switch", "-qc", "other", self.base)
        self.write("README.md", "Other history\n")
        tip = self.save("other")
        self.git("switch", "-q", "main")
        with self.assertRaisesRegex(gate.CoverageError, "not an ancestor"):
            self.event("push", {"before": tip, "after": self.head})

    def test_new_branch_and_initial_main(self):
        self.git("update-ref", "refs/remotes/origin/main", self.base)
        payload = {"before": "0" * 40, "after": self.head, "ref": "refs/heads/anas"}
        self.assertEqual(self.event("push", payload)[0], self.base)
        payload["ref"] = "refs/heads/main"
        base, head, kind = self.event("push", payload)
        self.assertEqual(kind, "initial-main-empty-tree")
        self.assertEqual(len(gate.changed_lines(self.repo, base, head, {PATH})[PATH]), 20)

    def test_local_manual_unknown_events_and_override(self):
        self.assertEqual(gate.comparison(self.repo, {}, explicit_base=self.base)[0], self.base)
        with self.assertRaises(gate.CoverageError):
            gate.comparison(self.repo, {})
        with self.assertRaises(gate.CoverageError):
            self.event("pull_request_target", {})
        with self.assertRaises(gate.CoverageError):
            gate.comparison(self.repo, {"GITHUB_ACTIONS": "true"}, {}, self.base)
        self.git("update-ref", "refs/remotes/origin/main", self.base)
        self.assertEqual(self.event("workflow_dispatch", {}, GITHUB_SHA=self.head)[0], self.base)

    def test_cli_writes_result_and_nonzero_for_real_negative_fixture(self):
        with patch.dict(os.environ, {"GITHUB_ACTIONS": "false"}), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            self.assertEqual(gate.main(["--repository", str(self.repo), "--base", self.base]), 0)
            self.report({1: False})
            self.assertEqual(gate.main(["--repository", str(self.repo), "--base", self.base]), 1)
        result = json.loads((self.repo / "backend-changed-coverage.json").read_text(encoding="utf-8"))
        self.assertEqual(result["status"], "fail")
        self.assertEqual(result["head"], self.head)


if __name__ == "__main__":
    unittest.main()
