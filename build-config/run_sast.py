"""Offline Semgrep CE gate. Only copied allowlisted source reaches a restricted container."""

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile
import uuid


ROOT = Path(__file__).resolve().parent.parent
VERSION = "1.181.0"
IMAGE = "semgrep/semgrep:1.181.0@sha256:81474464c1f07483ba0682a44787fd93c91397419762a04abe2bafaae396304b"
RULES = "build-config/security/rules.json"
MAX_BYTES = 1_048_576
JAVA_RULES = {"runtime-exec", "process-builder", "weak-digest", "weak-cipher", "obsolete-tls",
              "xxe-features", "object-deserialization", "sql-concatenation"}
JS_RULES = {"eval", "function-constructor", "dom-html", "document-write", "tls-verification", "cleartext-websocket"}
RULE_IDS = {"labsphere.java." + name for name in JAVA_RULES} | {"labsphere.js." + name for name in JS_RULES} | {"labsphere.react.raw-html"}


class SastError(Exception):
    """Safe diagnostic; no scanner stderr, source snippets or metavariables."""


def require(condition, message):
    if not condition:
        raise SastError(message)


def command(args, timeout=60, check=True):
    try:
        result = subprocess.run(args, capture_output=True, text=True, encoding="utf-8",
                                errors="replace", timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise SastError("Command unavailable/timed out; check the SAST guide privately.") from exc
    require(not check or result.returncode == 0, "Command failed; no raw output logged. Check the SAST guide.")
    return result


def checked_file(root, relative):
    parts = relative.split("/")
    require(not PurePosixPath(relative).is_absolute() and all(part not in ("", ".", "..") for part in parts)
            and "\\" not in relative and all(ord(char) >= 32 for char in relative), "Invalid source/report path.")
    current = root
    for part in parts:
        current = current / part
        require(not current.is_symlink() and not getattr(current, "is_junction", lambda: False)(),
                "Symlink/junction inputs/outputs are not allowed.")
    require(current.resolve().is_relative_to(root.resolve()), "Path escapes the repository.")
    if current.exists():
        require(current.is_file() and current.stat().st_nlink == 1, "Input/output must be an ordinary unlinked file.")
    return current


def eligible(path):
    return bool(re.fullmatch(r"backend/[^/]+/src/[^/]+/java/.+\.java", path)
                or (path.startswith("frontend/src/") and PurePosixPath(path).suffix in {".js", ".jsx", ".ts", ".tsx"}))


def source_inventory(root):
    prefix = ["git", "-C", str(root)]
    tracked = command([*prefix, "ls-files", "-z", "--", "backend", "frontend"]).stdout.split("\0")
    untracked = command([*prefix, "ls-files", "--others", "--exclude-standard", "-z", "--", "backend", "frontend"]).stdout.split("\0")
    require(not any(eligible(path) for path in untracked), "Stage new Java/frontend source before scanning; untracked source is not silently omitted.")
    sources = sorted({path for path in tracked if eligible(path)})
    require(sources and any(path.endswith(".java") for path in sources)
            and any(path.startswith("frontend/") for path in sources), "Both backend and frontend scan targets are required.")
    for path in sources:
        file = checked_file(root, path)
        require(file.is_file() and 0 < file.stat().st_size <= MAX_BYTES, "Missing, empty or oversized source; no silent skip allowed.")
        data = file.read_bytes()
        require(b"\0" not in data, "Binary source is not supported.")
        data.decode("utf-8-sig", errors="strict")
    return sources


def load_rules(root):
    path = checked_file(root, RULES)
    data = path.read_bytes()
    config = json.loads(data)
    require(set(config) == {"rules"} and isinstance(config["rules"], list), "Invalid local rule configuration.")
    ids = []
    for rule in config["rules"]:
        require(set(rule) <= {"id", "languages", "severity", "message", "pattern", "patterns", "pattern-either"},
                "Remote/path/validator/fix/options rule configuration is not allowed.")
        require(rule["severity"] == "ERROR" and rule["id"] in RULE_IDS, "Unexpected/nonblocking security rule.")
        expected = ["java"] if rule["id"].startswith("labsphere.java.") else ["javascript", "typescript"]
        require(rule["languages"] == expected, "Rule language scope changed; review the policy and tests.")
        require(sum(name in rule for name in ("pattern", "patterns", "pattern-either")) == 1, "Rule needs exactly one pattern definition.")
        ids.append(rule["id"])
    require(set(ids) == RULE_IDS and len(ids) == len(RULE_IDS), "Security rule missing or duplicated.")
    return data, hashlib.sha256(data).hexdigest()


def local_docker():
    require(not os.environ.get("DOCKER_HOST"), "Unset DOCKER_HOST before selecting an explicit local Docker context.")
    docker = shutil.which("docker")
    require(docker, "Docker CLI is required; start your local Linux engine yourself.")
    context = command([docker, "context", "show"]).stdout.strip()
    require(re.fullmatch(r"[A-Za-z0-9_.-]{1,100}", context), "Invalid Docker context name.")
    details = json.loads(command([docker, "context", "inspect", context]).stdout)
    endpoint = details[0]["Endpoints"]["docker"]["Host"]
    require(endpoint.startswith(("unix:///", "npipe://")), "Remote SSH/TCP Docker contexts are not allowed.")
    prefix = [docker, "--context", context]
    require(command([*prefix, "info", "--format", "{{.OSType}}"]).stdout.strip() == "linux", "Local Linux container engine required.")
    if command([*prefix, "image", "inspect", IMAGE], check=False).returncode:
        command([*prefix, "pull", IMAGE], timeout=900)
    return prefix


def container_args(prefix, directory, name, run_id, targets):
    return [*prefix, "run", "--rm", "--pull=never", "--name", name,
            "--label", "labsphere.sast.run=" + run_id,
            "--network", "none", "--read-only", "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges", "--user", "65532:65532",
            "--memory", "2g", "--cpus", "2", "--pids-limit", "256",
            "--tmpfs", "/tmp:rw,nosuid,nodev,noexec,size=268435456,mode=1777",
            # This is the isolated container's home, never a host environment change.
            "--env", "HOME=/tmp",
            "--env", "SEMGREP_SETTINGS_FILE=/tmp/semgrep-settings.yml",
            "--env", "SEMGREP_LOG_FILE=/tmp/semgrep.log",
            "--env", "SEMGREP_ENABLE_VERSION_CHECK=0",
            "--volume", str(directory) + ":/src:ro", "--workdir", "/src", IMAGE,
            "semgrep", "scan", "--oss-only", "--config", "/src/rules.json",
            "--metrics", "off", "--disable-version-check", "--disable-nosem",
            "--no-git-ignore", "--no-rewrite-rule-ids", "--strict", "--error", "--json",
            "--optimizations", "none",
            "--jobs", "2", "--timeout", "10", "--max-memory", "1024",
            "--max-target-bytes", str(MAX_BYTES), *targets]


def target_name(path):
    normalized = str(path)
    if normalized.startswith("/src/"):
        normalized = normalized[5:]
    if normalized.startswith("./"):
        normalized = normalized[2:]
    require(re.fullmatch(r"target_[0-9]{5}\.(java|js|jsx|ts|tsx)", normalized), "Unknown scanner target path.")
    return normalized


def validate_report(report, returncode, targets):
    require(report.get("version") == VERSION, "Scanner version does not match the pinned version.")
    require(report.get("errors") == [], "Scanner parse/timeout/configuration errors; refusing partial analysis.")
    require(not report.get("skipped_rules"), "Scanner skipped configured rules.")
    scanned = report["paths"]["scanned"]
    require(isinstance(scanned, list) and {target_name(path) for path in scanned} == set(targets)
            and len(scanned) == len(targets), "A required source file was skipped or scanned unexpectedly.")
    results = report["results"]
    require(isinstance(results, list), "Invalid scanner findings.")
    findings = []
    for result in results:
        rule_id = result["check_id"]
        file = target_name(result["path"])
        line = result["start"]["line"]
        require(rule_id in RULE_IDS and file in targets and type(line) is int and line > 0,
                "Invalid finding rule/path/line.")
        require(result["extra"]["severity"] == "ERROR" and not result["extra"].get("is_ignored", False),
                "Finding was downgraded/suppressed unexpectedly.")
        findings.append({"rule_id": rule_id, "path": targets[file], "line": line, "priority": "blocking"})
    require(returncode == (1 if findings else 0), "Scanner exit code/result mismatch; no success inferred.")
    return {"status": "fail" if findings else "pass", "scanner_version": VERSION,
            "image": IMAGE, "rule_count": len(RULE_IDS), "scanned_count": len(targets),
            "files_scanned": sorted(targets.values()), "findings": findings}


def scan_files(root, paths, prefix, rules_bytes):
    run_id = uuid.uuid4().hex
    name = "labsphere-sast-" + run_id
    with tempfile.TemporaryDirectory(prefix="labsphere-sast-") as temporary:
        directory = Path(temporary) / "input"
        directory.mkdir(mode=0o755)
        targets = {}
        try:
            for number, path in enumerate(paths):
                require(number < 100_000, "Too many source targets for this bounded runner.")
                source = checked_file(root, path)
                require(source.is_file() and 0 < source.stat().st_size <= MAX_BYTES, "Missing/empty/oversized scan input.")
                filename = f"target_{number:05d}" + source.suffix
                shutil.copyfile(source, directory / filename)
                targets[filename] = path
            (directory / "rules.json").write_bytes(rules_bytes)
            # Parent remains private; the mounted child must be readable by a non-root container.
            if os.name != "nt":
                for child in directory.iterdir():
                    child.chmod(0o444)
                directory.chmod(0o555)
            result = command(container_args(prefix, directory, name, run_id, list(targets)), timeout=300, check=False)
            return validate_report(json.loads(result.stdout), result.returncode, targets)
        finally:
            # A timed-out client can leave its container behind: remove only this exact owned run.
            label = command([*prefix, "inspect", "--format", '{{index .Config.Labels "labsphere.sast.run"}}', name], check=False)
            if label.returncode == 0:
                require(label.stdout.strip() == run_id, "Refusing cleanup of an unowned scanner container.")
                command([*prefix, "rm", "--force", name])
            if os.name != "nt":
                directory.chmod(0o700)
                for child in directory.iterdir():
                    child.chmod(0o600)


def test_engine(root, prefix, rules_bytes):
    fixture = "build-config/security/fixtures/"
    positives = scan_files(root, [fixture + "positive.java", fixture + "positive.tsx"], prefix, rules_bytes)
    require(positives["status"] == "fail" and {item["rule_id"] for item in positives["findings"]} == RULE_IDS,
            "Positive fixtures did not exercise every blocking security rule.")
    negatives = scan_files(root, [fixture + "negative.java", fixture + "negative.tsx"], prefix, rules_bytes)
    require(negatives["status"] == "pass", "Safe fixture unexpectedly matched a blocking rule.")
    try:
        scan_files(root, [fixture + "broken.java"], prefix, rules_bytes)
    except SastError as exc:
        require(str(exc) == "Scanner parse/timeout/configuration errors; refusing partial analysis.",
                "Malformed fixture failed for an unexpected reason.")
    else:
        raise SastError("Malformed Java fixture was not rejected.")
    print("SAST_ENGINE_TESTS_PASSED: all15 rules detected, safe fixtures clean, inline suppression ignored, malformed Java blocked")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("test", "scan"))
    args = parser.parse_args(argv)
    try:
        rules_bytes, rules_hash = load_rules(ROOT)
        prefix = local_docker()
        if args.command == "test":
            test_engine(ROOT, prefix, rules_bytes)
            return 0
        sources = source_inventory(ROOT)
        report = scan_files(ROOT, sources, prefix, rules_bytes)
        report["rules_sha256"] = rules_hash
        report["commit"] = command(["git", "-C", str(ROOT), "rev-parse", "HEAD"]).stdout.strip()
        report["working_tree_modified"] = bool(command(["git", "-C", str(ROOT), "diff", "--name-only", "HEAD", "--", "backend", "frontend"]).stdout.strip())
        checked_file(ROOT, "sast-report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(f"SAST_{report['status'].upper()}: {report['scanned_count']} files, {len(RULE_IDS)} rules, {len(report['findings'])} blocking findings; sanitized sast-report.json")
        for finding in report["findings"]:
            print(json.dumps(finding, ensure_ascii=True))
        return 0 if report["status"] == "pass" else 1
    except (SastError, OSError, ValueError, KeyError, TypeError, RuntimeError) as exc:
        print("ERROR: " + (str(exc) if isinstance(exc, SastError) else "Invalid scanner input/output; no raw sensitive output logged."), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
