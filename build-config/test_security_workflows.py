"""Guard the approved active security gates after removing inactive CodeQL."""

from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]


class SecurityWorkflowsTest(unittest.TestCase):
    def test_only_active_workflow_definitions_remain(self):
        workflows = ROOT / ".github/workflows"
        self.assertEqual({path.name for path in workflows.glob("*.yml")},
                         {"ci.yml", "pr-metadata.yml"})
        self.assertFalse((workflows / "codeql.yml").exists())

    def test_all_four_required_jobs_and_existing_security_tools_remain(self):
        ci = (ROOT / ".github/workflows/ci.yml").read_text()
        jobs = ci.split("\njobs:\n", 1)[1]
        self.assertEqual(set(re.findall(r"^  ([a-z]+):$", jobs, re.MULTILINE)),
                         {"backend", "frontend", "platform", "secrets"})
        for gate in ("Backend quality", "Frontend quality", "Platform safety", "Secret scan",
                     "run_sast.py test", "run_sast.py scan", "gitleaks", "aquasecurity/trivy-action@",
                     "npm audit --audit-level=high", "ignore-unfixed: false",
                     "Scan backend runtime OS packages before accepting main"):
            self.assertIn(gate, ci)
        self.assertNotIn("github/codeql-action/", ci)


if __name__ == "__main__":
    unittest.main()
