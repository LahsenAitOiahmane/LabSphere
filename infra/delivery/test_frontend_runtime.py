"""Regression policy for the patched frontend image and full-image CI gate."""

from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[2]


class FrontendRuntimeTest(unittest.TestCase):
    def setUp(self):
        self.recipe = (ROOT / "frontend/Dockerfile").read_text()
        self.workflow = (ROOT / ".github/workflows/ci.yml").read_text()

    def test_patch_is_in_runtime_not_node_builder_and_keeps_pinned_baselines(self):
        self.assertIn("FROM node:24-alpine@sha256:", self.recipe)
        marker = "FROM nginx:stable-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3 AS runtime"
        build, runtime = self.recipe.split(marker)
        self.assertNotIn("RUN apk add", build)
        self.assertIn("RUN apk add --no-cache --upgrade", runtime)
        for package in ("brotli-libs>=1.2.1-r0", "curl>=8.23.0-r0", "libcurl>=8.23.0-r0",
                        "libexpat>=2.10.0-r0", "libx11>=1.8.14-r0", "libcrypto3>=3.5.9-r2",
                        "libssl3>=3.5.9-r2", "libxml2>=2.13.9-r5", "busybox>=1.37.0-r32",
                        "busybox-binsh>=1.37.0-r32", "ssl_client>=1.37.0-r32"):
            self.assertIn("'" + package + "'", runtime)
        for unsafe in ("--allow-untrusted", "/edge/", "|| true", "--no-check-certificate"):
            self.assertNotIn(unsafe, runtime)
        self.assertLess(runtime.index("RUN apk add"), runtime.index("USER 101:101"))
        self.assertIn("EXPOSE 8080", runtime)
        self.assertIn('ENTRYPOINT ["nginx", "-g", "daemon off;"]', runtime)

    def test_ci_builds_complete_image_and_scans_it_without_ignoring_findings(self):
        self.assertIn("docker build -f frontend/Dockerfile -t labsphere/frontend:ci .", self.workflow)
        scan = self.workflow.split("- name: Scan complete frontend runtime image before accepting main", 1)[1]
        scan = scan.split("\n      - uses:", 1)[0]
        for setting in ("image-ref: labsphere/frontend:ci", "severity: HIGH,CRITICAL",
                        "exit-code: '1'", "ignore-unfixed: false", "version: v0.77.0",
                        "list-all-pkgs: true", "output: ${{ github.workspace }}/frontend-image-trivy.json"):
            self.assertIn(setting, scan)
        self.assertNotIn("continue-on-error", scan)
        self.assertIn("name: frontend-image-security", self.workflow)
        self.assertIn("path: frontend-image-trivy.json", self.workflow)

    def test_ci_checks_non_root_read_only_configuration_and_existing_tools_remain(self):
        validation = self.workflow.split("- name: Validate frontend Nginx as non-root with read-only runtime", 1)[1]
        validation = validation.split("\n      - name:", 1)[0]
        for flag in ("--network none", "--user 101:101", "--cap-drop ALL",
                     "--security-opt no-new-privileges:true", "--read-only",
                     "--tmpfs /tmp:size=16m,mode=1777", "labsphere/frontend:ci -t"):
            self.assertIn(flag, validation)
        for gate in ("npm run typecheck", "npm run lint", "npm test", "npm audit --audit-level=high",
                     "run_sast.py scan", "Scan backend runtime OS packages before accepting main"):
            self.assertIn(gate, self.workflow)

    def test_http_smoke_test_exposes_no_ports_or_host_secrets_and_cleans_only_its_id(self):
        smoke = (ROOT / "build-config/check_frontend_image.sh").read_text()
        self.assertIn("bash build-config/check_frontend_image.sh", self.workflow)
        for boundary in ("--network none", "--user 101:101", "--cap-drop ALL", "--read-only",
                         "--security-opt no-new-privileges:true", "--tmpfs /tmp:size=16m,mode=1777"):
            self.assertIn(boundary, smoke)
        self.assertIn("[[ $task_container =~ ^[a-f0-9]{64}$ ]]", smoke)
        self.assertIn('docker rm --force "$task_container"', smoke)
        self.assertNotIn("--publish", smoke)
        self.assertNotIn("--volume", smoke)
        self.assertNotIn("--mount", smoke)
        self.assertIn("http://127.0.0.1:8080/healthz", smoke)
        self.assertIn("FRONTEND_PRIVATE_RUNTIME_AND_ASSETS_OK", smoke)


if __name__ == "__main__":
    unittest.main()
