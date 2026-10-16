"""Require 80% coverage of changed executable backend Java lines; no third-party packages."""

import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import xml.etree.ElementTree as ET


THRESHOLD = 80
BOOTSTRAPS = {
    "api-gateway": ("gateway", "Gateway"),
    "equipment-service": ("equipment", "Equipment"),
    "maintenance-service": ("maintenance", "Maintenance"),
    "calibration-service": ("calibration", "Calibration"),
    "stock-service": ("stock", "Stock"),
    "document-service": ("document", "Document"),
    "notification-service": ("notification", "Notification"),
}
SOURCE = re.compile(r"backend/([^/]+)/src/main/java/(.+\.java)\Z")
HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@", re.MULTILINE)
SHA = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})\Z")


class CoverageError(Exception):
    """Safe diagnostic; never include source lines or subprocess output."""


def require(condition, message):
    if not condition:
        raise CoverageError(message)


def git(repo, *args, input_bytes=None):
    result = subprocess.run(
        ["git", "-C", str(repo), *args], input=input_bytes,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60, check=False,
    )
    require(result.returncode == 0, "Git comparison failed; fetch full history and verify the baseline/head.")
    return result.stdout.decode("utf-8", errors="strict")


def commit(repo, value):
    require(isinstance(value, str) and SHA.fullmatch(value), "Expected a full immutable Git commit SHA.")
    resolved = git(repo, "rev-parse", "--verify", value + "^{commit}").strip()
    require(resolved == value, "Git commit identity mismatch.")
    return resolved


def comparison(repo, environ, event=None, explicit_base=None):
    head = git(repo, "rev-parse", "HEAD^{commit}").strip()
    require(SHA.fullmatch(head), "Invalid checkout HEAD.")
    if environ.get("GITHUB_ACTIONS") != "true":
        require(explicit_base is not None, "Local usage requires --base with a full commit SHA.")
        base = commit(repo, explicit_base)
        return git(repo, "merge-base", base, head).strip(), head, "local-merge-base"
    require(explicit_base is None, "CI cannot override the event baseline.")
    if event is None:
        event = json.loads(Path(environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    name = environ.get("GITHUB_EVENT_NAME")
    if name == "pull_request":
        expected = commit(repo, event["pull_request"]["head"]["sha"])
        base = commit(repo, event["pull_request"]["base"]["sha"])
        kind = "pr-merge-base"
    elif name == "merge_group":
        expected = commit(repo, event["merge_group"]["head_sha"])
        base = commit(repo, event["merge_group"]["base_sha"])
        kind = "merge-group-base"
    elif name == "push":
        expected = commit(repo, event["after"])
        require(expected == head, "Checkout must match the event head; reports must use the same source.")
        before = event["before"]
        require(isinstance(before, str) and SHA.fullmatch(before), "Invalid push baseline.")
        if set(before) == {"0"}:
            if event["ref"] == "refs/heads/main":
                return git(repo, "hash-object", "-t", "tree", "--stdin", input_bytes=b"").strip(), head, "initial-main-empty-tree"
            base = git(repo, "rev-parse", "refs/remotes/origin/main^{commit}").strip()
            kind = "new-branch-main-merge-base"
        else:
            base = commit(repo, before)
            require(git(repo, "merge-base", base, head).strip() == base,
                    "Push baseline is not an ancestor; refusing a rewritten-history comparison.")
            return base, head, "push-before"
    elif name == "workflow_dispatch":
        expected = commit(repo, environ["GITHUB_SHA"])
        base = git(repo, "rev-parse", "refs/remotes/origin/main^{commit}").strip()
        kind = "manual-main-merge-base"
    else:
        raise CoverageError("Unsupported CI event; no implicit empty comparison is permitted.")
    require(expected == head, "Checkout must match the event head; reports must use the same source.")
    return git(repo, "merge-base", base, head).strip(), head, kind


def source_module(path):
    match = SOURCE.fullmatch(path)
    if not match:
        return None
    require(all(ord(char) >= 32 for char in path) and "\\" not in path
            and not any(part in (".", "..") for part in path.split("/")), "Unsupported Java source path.")
    return match.group(1)


def safe_path(repo, relative):
    path = repo / relative
    require(path.resolve().is_relative_to(repo.resolve()), "Source/report path escapes the repository.")
    for part in path.relative_to(repo).parts:
        repo = repo / part
        require(not repo.is_symlink() and not getattr(repo, "is_junction", lambda: False)(),
                "Refusing a symlink/junction in coverage input/output.")
    return path


def inventory(repo, head):
    paths = git(repo, "ls-tree", "-r", "-z", "--name-only", head, "--", "backend").split("\0")
    sources = {path for path in paths if source_module(path)}
    require(sources, "No tracked backend production Java sources found.")
    dirty = git(repo, "diff", "--name-only", "-z", "HEAD", "--", "backend").split("\0")
    untracked = git(repo, "ls-files", "--others", "--exclude-standard", "-z", "--", "backend").split("\0")
    require(not any(source_module(path) for path in dirty + untracked),
            "Production Java sources differ from HEAD; commit source and rebuild before measuring.")
    for path in sources:
        require(safe_path(repo, path).is_file(), "Tracked Java source is missing from the checkout.")
    return sources


def changed_lines(repo, base, head, sources):
    changed = git(repo, "diff", "--no-renames", "--name-only", "-z", "--diff-filter=ACMRT",
                  base, head, "--", "backend").split("\0")
    result = {}
    for path in changed:
        if path not in sources:
            continue
        patch = git(repo, "diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--text",
                    "--unified=0", base, head, "--", ":(literal)" + path)
        lines = set()
        for start, count in HUNK.findall(patch):
            start, count = int(start), int(count or "1")
            lines.update(range(start, start + count))
        result[path] = lines
    return result


def pure_bootstrap(path, content):
    module = source_module(path)
    if module not in BOOTSTRAPS:
        return False
    package, name = BOOTSTRAPS[module]
    if path != f"backend/{module}/src/main/java/com/labsphere/{package}/{name}Application.java":
        return False
    expected = f"""package com.labsphere.{package};
import com.labsphere.platform.security.PlatformSecurityConfiguration;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;
@SpringBootApplication
@Import(PlatformSecurityConfiguration.class)
public class {name}Application {{
  public static void main(String[] args) {{
    SpringApplication.run({name}Application.class, args);
  }}
}}"""
    return content.split() == expected.split()


def load_report(repo, module):
    path = safe_path(repo, f"backend/{module}/target/site/jacoco/jacoco.xml")
    require(path.is_file(), f"Missing JaCoCo XML for module {module}; run clean verify.")
    require(path.stat().st_size <= 20_000_000, "JaCoCo report exceeds the supported size.")
    data = path.read_bytes()
    require(b"<!ENTITY" not in data.upper(), "XML entity declarations are not permitted.")
    try:
        root = ET.fromstring(data)
    except ET.ParseError as exc:
        raise CoverageError(f"Malformed JaCoCo XML for module {module}.") from exc
    require(root.tag == "report", "Expected a JaCoCo report root.")
    files = {}
    for package in root.findall("package"):
        package_name = package.attrib["name"]
        prefix = f"backend/{module}/src/main/java/" + (package_name + "/" if package_name else "")
        # Abstract interfaces can have a source identity but no executable lines.
        identities = {}
        for item in package.findall("class"):
            if "sourcefilename" not in item.attrib:
                continue
            counter = item.find("counter[@type='LINE']")
            counts = [int(counter.attrib[attr]) for attr in ("missed", "covered")] if counter is not None else [0, 0]
            require(all(count >= 0 for count in counts), "Invalid class line counter.")
            count = sum(counts)
            instructions = item.find("counter[@type='INSTRUCTION']")
            if instructions is not None:
                instruction_counts = [int(instructions.attrib[attr]) for attr in ("missed", "covered")]
                require(all(value >= 0 for value in instruction_counts), "Invalid class instruction counter.")
                require(not sum(instruction_counts) or count > 0,
                        "Executable class is missing debug line metadata; rebuild with debug information.")
            name = item.attrib["sourcefilename"]
            identities[name] = max(identities.get(name, 0), count)
        for item in package.findall("sourcefile"):
            name = item.attrib["name"]
            require(PurePosixPath(name).name == name, "Invalid report source name.")
            source_path = prefix + name
            require(source_module(source_path) == module and source_path not in files,
                    "Duplicate/invalid report source mapping.")
            values = {}
            for line in item.findall("line"):
                nr, ci, mi = (int(line.attrib[attr]) for attr in ("nr", "ci", "mi"))
                require(nr > 0 and ci >= 0 and mi >= 0 and ci + mi > 0 and nr not in values,
                        "Invalid/duplicate executable line counters.")
                values[nr] = ci > 0
            counter = item.find("counter[@type='LINE']")
            require(counter is not None or not values, "Missing source-file line counter.")
            if counter is not None:
                covered, missed = (int(counter.attrib[attr]) for attr in ("covered", "missed"))
                require(covered == sum(values.values()) and missed == len(values) - covered,
                        "Incomplete source-file line records/counters.")
            require(not identities.get(name, 0) or values, "Executable class is missing source line records.")
            files[source_path] = values
            identities.pop(name, None)
        for name, count in identities.items():
            source_path = prefix + name
            require(PurePosixPath(name).name == name and source_module(source_path) == module,
                    "Invalid class source identity.")
            require(count == 0, "Executable class has no source-file coverage records.")
            files.setdefault(source_path, {})
    return files


def evaluate(repo, sources, changed):
    reports = {}
    for module in sorted({source_module(path) for path in sources}):
        reports.update(load_report(repo, module))
    scopes = {}
    for path in sorted(sources):
        content = safe_path(repo, path).read_text(encoding="utf-8")
        if PurePosixPath(path).name in ("package-info.java", "module-info.java"):
            scopes[path] = "java-metadata"
        elif pure_bootstrap(path, content):
            scopes[path] = "verified-pure-bootstrap"
        else:
            require(path in reports, f"Missing source coverage mapping: {path}. Check exclusions/debug metadata and rebuild.")
            require(all(nr <= len(content.splitlines()) for nr in reports[path]),
                    "Coverage line exceeds source length; rebuild reports.")
            scopes[path] = "measured"
    details = []
    for path in sorted(changed):
        require(path in scopes, "Changed source is outside the tracked source inventory.")
        if scopes[path] != "measured":
            details.append({"path": path, "scope": scopes[path]})
            continue
        lines = reports[path]
        executable = set(lines) & changed[path]
        covered = sum(lines[nr] for nr in executable)
        details.append({"path": path, "scope": "measured", "covered": covered,
                        "executable": len(executable), "uncovered_lines": sorted(nr for nr in executable if not lines[nr])})
    covered = sum(item.get("covered", 0) for item in details)
    total = sum(item.get("executable", 0) for item in details)
    return {"threshold_percent": THRESHOLD, "covered": covered, "executable": total,
            "coverage_percent": round(100 * covered / total, 2) if total else None,
            "status": "pass" if covered * 100 >= total * THRESHOLD else "fail",
            "applicability": "changed-executable-lines" if total else "no-changed-executable-lines",
            "files": details}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", help="full local baseline commit SHA; forbidden in GitHub CI")
    parser.add_argument("--repository", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args(argv)
    repo = args.repository.resolve()
    try:
        base, head, kind = comparison(repo, os.environ, explicit_base=args.base)
        sources = inventory(repo, head)
        result = evaluate(repo, sources, changed_lines(repo, base, head, sources))
        result.update({"base": base, "head": head, "comparison": kind})
        safe_path(repo, "backend-changed-coverage.json").write_text(
            json.dumps(result, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(result, ensure_ascii=True))
        return 0 if result["status"] == "pass" else 1
    except (CoverageError, OSError, ValueError, KeyError, TypeError, RuntimeError, subprocess.TimeoutExpired) as exc:
        print("ERROR: " + (str(exc) if isinstance(exc, CoverageError)
                           else "Coverage input/command is invalid or unavailable; rebuild and inspect the guide."), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
