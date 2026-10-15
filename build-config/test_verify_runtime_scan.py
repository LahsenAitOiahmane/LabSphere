"""Regression checks for false-green runtime scan reports (no network required)."""

from pathlib import Path
import unittest

from verify_runtime_scan import expected_jars, validate_report


class RuntimeScanTest(unittest.TestCase):
    def setUp(self):
        self.expected = {"one-1.jar", "two-1.jar"}
        self.report = {
            "Results": [
                {
                    "Target": "Java",
                    "Type": "jar",
                    "Packages": [
                        {
                            "Name": "library",
                            "FilePath": f"service/target/{name}/BOOT-INF/lib/library.jar",
                        }
                        for name in self.expected
                    ],
                }
            ]
        }

    def test_complete_runtime_report_passes(self):
        self.assertEqual(validate_report(self.report, self.expected), 2)

    def test_missing_application_fails(self):
        self.report["Results"][0]["Packages"].pop()
        with self.assertRaisesRegex(ValueError, "coverage missing"):
            validate_report(self.report, self.expected)

    def test_source_only_report_fails(self):
        for result in self.report["Results"]:
            result["Type"] = "pom"
        with self.assertRaises(ValueError):
            validate_report(self.report, self.expected)

    def test_empty_package_inventory_fails(self):
        self.report["Results"][0]["Packages"] = []
        with self.assertRaises(ValueError):
            validate_report(self.report, self.expected)

    def test_missing_archive_path_fails(self):
        self.report["Results"][0]["Packages"][0].pop("FilePath")
        with self.assertRaises(ValueError):
            validate_report(self.report, self.expected)

    def test_nonbuild_archive_path_fails(self):
        self.report["Results"][0]["Packages"][0]["FilePath"] = "unbuilt/one-1.jar/library.jar"
        with self.assertRaises(ValueError):
            validate_report(self.report, self.expected)

    def test_maven_discovers_apps_not_shared_library(self):
        repository = Path(__file__).resolve().parent.parent
        discovered = expected_jars(repository)
        self.assertIn("api-gateway-0.1.0-SNAPSHOT.jar", discovered)
        self.assertIn("document-service-0.1.0-SNAPSHOT.jar", discovered)
        self.assertNotIn("platform-security-0.1.0-SNAPSHOT.jar", discovered)
        self.assertEqual(len(discovered), 7)


if __name__ == "__main__":
    unittest.main()
