"""Offline recipe parity and pre-merge runtime OS scan regressions."""

from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[2]


def runtime_patch(text):
    base = text.split(" AS runtime-base\n", 1)[1].split("\nFROM runtime-base AS runtime", 1)[0]
    return re.search(r"RUN apt-get update.*", base, re.DOTALL).group(0).strip()


class RuntimeBaseTest(unittest.TestCase):
    def test_both_recipes_share_pinned_java21_base_and_identical_patch(self):
        recipes = [(ROOT / name).read_text(encoding="utf-8") for name in (
            "backend/Dockerfile", "infra/delivery/backend.Dockerfile")]
        base = "FROM eclipse-temurin:21-jre-jammy@sha256:c49679030e6d840bd2ec87f6f0fe4bef44f788db4b80128c2b09f71563aa1a7f AS runtime-base"
        for recipe in recipes:
            self.assertIn(base, recipe)
            self.assertIn("USER 10001:10001", recipe)
        self.assertEqual(runtime_patch(recipes[0]), runtime_patch(recipes[1]))

    def test_security_packages_have_fail_closed_minimum_versions(self):
        patch = runtime_patch((ROOT / "infra/delivery/backend.Dockerfile").read_text())
        self.assertIn("--only-upgrade libssl3 libbrotli1", patch)
        for package, version in (("libssl3", "3.0.2-0ubuntu1.30"),
                                 ("libbrotli1", "1.0.9-2ubuntu0.1"),
                                 ("apt", "2.4.15ubuntu0.1"),
                                 ("libapt-pkg6.0", "2.4.15ubuntu0.1"),
                                 ("libc6", "2.35-0ubuntu3.19"),
                                 ("libc-bin", "2.35-0ubuntu3.19"),
                                 ("locales", "2.35-0ubuntu3.19"),
                                 ("curl", "7.81.0-1ubuntu1.33"),
                                 ("libcurl4", "7.81.0-1ubuntu1.33"),
                                 ("dpkg", "1.21.1ubuntu2.7"),
                                 ("wget", "1.21.2-2ubuntu1.6"),
                                 ("tar", "1.34+dfsg-1ubuntu0.1.22.04.7")):
            self.assertIn("dpkg --compare-versions \"$(dpkg-query -W -f='${Version}' "
                          + package + ")\" ge '" + version + "'", patch)
        self.assertIn("rm -rf /var/lib/apt/lists/*", patch)
        self.assertNotIn("|| true", patch)
        self.assertNotIn("--allow-unauthenticated", patch)
        self.assertIn('apt-get update -o Acquire::Retries=0', patch)
        self.assertIn('apt-get -o Acquire::Retries=0 install', patch)

    def test_ci_builds_and_scans_the_same_runtime_stage_without_ignoring_findings(self):
        workflow = (ROOT / ".github/workflows/ci.yml").read_text()
        self.assertIn("docker build --target runtime-base -f infra/delivery/backend.Dockerfile "
                      "-t labsphere/runtime-base:ci .", workflow)
        scan = workflow.split("- name: Scan backend runtime OS packages before accepting main", 1)[1]
        scan = scan.split("\n      - name:", 1)[0]
        for setting in ("image-ref: labsphere/runtime-base:ci", "severity: HIGH,CRITICAL",
                        "exit-code: '1'", "ignore-unfixed: false", "version: v0.77.0",
                        "output: backend-base-trivy.json"):
            self.assertIn(setting, scan)
        self.assertNotIn("continue-on-error", scan)
        self.assertIn("            backend-base-trivy.json", workflow)


if __name__ == "__main__":
    unittest.main()
