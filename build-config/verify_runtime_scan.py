"""Fail closed unless Trivy inspected every executable Maven application JAR."""

import argparse
import json
from pathlib import Path, PurePosixPath
import xml.etree.ElementTree as ET


NS = {"m": "http://maven.apache.org/POM/4.0.0"}


def expected_jars(repository: Path) -> set[str]:
    parent = ET.parse(repository / "pom.xml").getroot()
    version = parent.findtext("m:version", namespaces=NS)
    if not version:
        raise ValueError("Parent project version is missing")
    expected = set()
    for module in parent.findall("m:modules/m:module", NS):
        project = ET.parse(repository / module.text / "pom.xml").getroot()
        plugins = project.findall("m:build/m:plugins/m:plugin", NS)
        if any(
            plugin.findtext("m:artifactId", namespaces=NS)
            == "spring-boot-maven-plugin"
            for plugin in plugins
        ):
            artifact = project.findtext("m:artifactId", namespaces=NS)
            if not artifact:
                raise ValueError(f"Missing artifactId in {module.text}")
            expected.add(f"{artifact}-{version}.jar")
    if not expected:
        raise ValueError("No executable Spring Boot applications discovered")
    return expected


def validate_report(report: dict, expected: set[str]) -> int:
    scanned = set()
    for result in report.get("Results", []):
        if result.get("Type") != "jar" or not result.get("Packages"):
            continue
        # Trivy 0.76 groups archives under Target="Java". Per-package FilePath
        # identifies the outer application JAR and the nested dependency JAR.
        for package in result["Packages"]:
            path = PurePosixPath(str(package.get("FilePath", "")).replace("\\", "/"))
            for index, part in enumerate(path.parts):
                if part in expected and index > 0 and path.parts[index - 1] == "target":
                    scanned.add(part)
    missing = expected - scanned
    if missing:
        raise ValueError("Runtime archive scan coverage missing: " + ", ".join(sorted(missing)))
    return len(expected)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    parser.add_argument("--repository", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args()
    report = json.loads(args.report.read_text(encoding="utf-8"))
    count = validate_report(report, expected_jars(args.repository))
    print(f"Verified runtime dependency scan coverage for {count} executable JARs")


if __name__ == "__main__":
    main()
