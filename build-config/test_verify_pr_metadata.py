"""Token-free fixtures; no API calls, issue changes or real PRs are created."""

from copy import deepcopy
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from verify_pr_metadata import DEPENDABOT_ID, REPOSITORY, validate_event


def event(title="feat(equipment): SCRUM-77 add equipment", branch="anas"):
    return {
        "repository": {"full_name": REPOSITORY},
        "pull_request": {
            "title": title,
            "user": {"login": "4n4s2l2rn", "id": 256844771, "type": "User"},
            "base": {"ref": "main", "repo": {"full_name": REPOSITORY}},
            "head": {"ref": branch, "repo": {"full_name": REPOSITORY}},
        },
    }


def bot_event():
    result = event("build(deps): bump a library", "dependabot/maven/example")
    result["pull_request"]["user"] = {
        "login": "dependabot[bot]", "id": DEPENDABOT_ID, "type": "Bot"
    }
    return result


class PrMetadataTest(unittest.TestCase):
    def test_fixed_personal_branches_do_not_need_renaming(self):
        for branch in ("anas", "sultan", "mohamed", "lahsen"):
            with self.subTest(branch=branch):
                self.assertEqual(validate_event(event(branch=branch)), ("SCRUM-77",))

    def test_foundation_pr_and_multiple_keys(self):
        self.assertEqual(validate_event(event("build: SCRUM-70 SCRUM-71 SCRUM-70")),
                         ("SCRUM-70", "SCRUM-71"))

    def test_parentheses_and_colon_boundaries(self):
        self.assertEqual(validate_event(event("fix: (SCRUM-68): links")), ("SCRUM-68",))

    def test_bad_or_missing_keys(self):
        for title in ("fix stuff", "CAC-68 fix", "scrum-68", "SCRUM-<number>",
                      "SCRUM-0", "SCRUM-01", "X-SCRUM-68", "SCRUM-68suffix",
                      "SCRUM-68_more", "SCRUM-68-more", "SCRUM-12345678901"):
            with self.subTest(title=title), self.assertRaises(ValueError):
                validate_event(event(title))

    def test_title_types_and_control_characters(self):
        for title in (None, [], "", "x" * 513, "SCRUM-68\nsecret", "SCRUM-68\x00"):
            with self.subTest(title=title), self.assertRaises(ValueError):
                validate_event(event(title))

    def test_shell_text_is_data_only(self):
        self.assertEqual(validate_event(event('SCRUM-68 $(echo unsafe) `echo nope`')),
                         ("SCRUM-68",))

    def test_verified_dependabot_is_exempt(self):
        self.assertEqual(validate_event(bot_event()), ())

    def test_bot_name_or_branch_alone_cannot_bypass(self):
        for name, value in (("id", 1), ("id", str(DEPENDABOT_ID)), ("type", "User"),
                            ("login", "someone")):
            candidate = bot_event()
            candidate["pull_request"]["user"][name] = value
            with self.subTest(field=name), self.assertRaises(ValueError):
                validate_event(candidate)
        with self.assertRaises(ValueError):
            validate_event(event("build(deps): no issue", "dependabot/maven/example"))

    def test_bot_exception_does_not_cover_human_branch_or_fork(self):
        for path, value in (("ref", "lahsen"), ("ref", "dependabot/"),
                            ("repo", {"full_name": "other/LabSphere"})):
            candidate = bot_event()
            candidate["pull_request"]["head"][path] = value
            with self.subTest(field=path), self.assertRaises(ValueError):
                validate_event(candidate)

    def test_wrong_repository_or_base_fails(self):
        for mutate in (lambda x: x["repository"].update(full_name="other/repo"),
                       lambda x: x["pull_request"]["base"].update(ref="sultan"),
                       lambda x: x["pull_request"]["base"]["repo"].update(full_name="other/repo")):
            candidate = event()
            mutate(candidate)
            with self.assertRaises(ValueError):
                validate_event(candidate)

    def test_malformed_inputs_fail(self):
        for candidate in (None, [], {}, {"repository": None}, {"repository": []}):
            with self.subTest(candidate=candidate), self.assertRaises(ValueError):
                validate_event(candidate)
        for field in ("base", "head", "title", "user"):
            candidate = deepcopy(event())
            del candidate["pull_request"][field]
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate_event(candidate)

    def run_cli(self, data, event_name="pull_request"):
        with tempfile.TemporaryDirectory(prefix="labsphere-pr-test-") as directory:
            path = Path(directory) / "event.json"
            path.write_text(data, encoding="utf-8")
            environment = dict(os.environ, GITHUB_EVENT_NAME=event_name, GITHUB_EVENT_PATH=str(path))
            return subprocess.run([sys.executable, "-B", str(Path(__file__).with_name("verify_pr_metadata.py"))],
                                  env=environment, capture_output=True, text=True, check=False)

    def test_cli_passes_and_prints_only_extracted_keys(self):
        result = self.run_cli(json.dumps(event("SCRUM-68 do-not-print-this")))
        self.assertEqual(result.returncode, 0)
        self.assertIn("SCRUM-68", result.stdout)
        self.assertNotIn("do-not-print-this", result.stdout + result.stderr)

    def test_cli_failure_does_not_echo_title(self):
        result = self.run_cli(json.dumps(event("sensitive-looking-fixture-no-key")))
        self.assertEqual(result.returncode, 1)
        self.assertNotIn("sensitive-looking", result.stdout + result.stderr)

    def test_cli_invalid_json_and_wrong_event_fail(self):
        self.assertEqual(self.run_cli("not-json").returncode, 1)
        self.assertEqual(self.run_cli(json.dumps(event()), "pull_request_target").returncode, 1)


if __name__ == "__main__":
    unittest.main()
