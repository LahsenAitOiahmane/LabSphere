#!/usr/bin/env python3
"""Fixed main-only VM pull delivery. Installed/operator-owned; never a PR runner."""

import base64
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.error
import urllib.parse
import urllib.request

REPOSITORY = "LahsenAitOiahmane/LabSphere"
REPOSITORY_ID = 1418870313
WORKFLOW_ID = 385551417
CHECKS = {"Backend quality", "Frontend quality", "Platform safety", "Secret scan"}
STATE = Path("/srv/labsphere/delivery")
TOKEN = Path("/etc/labsphere-delivery/github-token")
PIECE_USED_ENABLED = Path("/etc/labsphere-delivery/piece-used-enabled")
SERVICE_SECRETS = Path("/srv/labsphere/config/secrets")
RUNTIME = Path("/etc/labsphere-delivery/runtime.json")
PROJECT = "labsphere-app"
MODULES = {
    "api-gateway": 8080, "equipment-service": 8082, "maintenance-service": 8083,
    "calibration-service": 8084, "stock-service": 8085, "document-service": 8086,
    "notification-service": 8087,
}
TRIVY = "aquasec/trivy:0.76.0@sha256:2416d1f74045b57274df1a340eee6b510cacd73c66a6ccb8da092b117eb7d222"


class DeliveryError(Exception):
    """Diagnostics intentionally omit subprocess output, tokens and code."""


def valid_sha(value):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{40}", value):
        raise DeliveryError("invalid commit identity")
    return value


def approved_run(runs, sha):
    """The latest attempt for this exact main push must succeed; no stale fallback."""
    valid_sha(sha)
    if not isinstance(runs, list):
        raise DeliveryError("invalid workflow list")
    eligible = [r for r in runs if isinstance(r, dict)
                and r.get("workflow_id") == WORKFLOW_ID and r.get("event") == "push"
                and r.get("head_sha") == sha and r.get("head_branch") == "main"
                and isinstance(r.get("head_repository"), dict)
                and r["head_repository"].get("id") == REPOSITORY_ID
                and type(r.get("id")) is int]
    if not eligible:
        return None
    latest = max(eligible, key=lambda r: r["id"])
    if latest.get("status") != "completed" or latest.get("conclusion") != "success":
        return None
    if type(latest.get("run_attempt")) is not int or latest["run_attempt"] < 1:
        raise DeliveryError("invalid workflow attempt")
    return latest


def verify_jobs(payload):
    jobs = payload.get("jobs")
    if not isinstance(jobs, list) or payload.get("total_count") != len(jobs):
        raise DeliveryError("incomplete job inventory")
    names = [j.get("name") for j in jobs if isinstance(j, dict)]
    if len(names) != len(jobs) or len(set(names)) != len(names):
        raise DeliveryError("duplicate or malformed jobs")
    if not CHECKS.issubset(names):
        raise DeliveryError("required CI job missing")
    for job in jobs:
        if job.get("name") in CHECKS and (
            job.get("status") != "completed" or job.get("conclusion") != "success"
        ):
            raise DeliveryError("required CI job did not succeed")


def extract_source(archive, destination):
    """Reject links/special files, traversal, duplicate paths and archive bombs."""
    with tarfile.open(archive, "r:") as source:
        members = source.getmembers()
        if not members or len(members) > 10000 or sum(m.size for m in members) > 128 * 1024 * 1024:
            raise DeliveryError("source archive size rejected")
        seen = set()
        for member in members:
            path = PurePosixPath(member.name)
            if (path.is_absolute() or ".." in path.parts or ".git" in path.parts
                    or "\\" in member.name or ":" in member.name or not path.parts
                    or str(path) in seen or not (member.isfile() or member.isdir())):
                raise DeliveryError("unsafe source archive")
            seen.add(str(path))
        source.extractall(destination, members=members, filter="data")


def runtime_profile(path=None):
    """Only a root-owned explicit operator profile can change the VM environment."""
    path = RUNTIME if path is None else path
    if path.is_symlink():
        raise DeliveryError("unsafe runtime profile")
    if not path.exists():
        return None
    protected(path)
    if not path.is_file() or path.stat().st_size > 1024:
        raise DeliveryError("runtime profile too large")
    value = json.loads(path.read_text(encoding="utf-8"))
    if value != {"version": 1, "profile": "azure-equipment-v1"} or type(value.get("version")) is not int:
        raise DeliveryError("unknown runtime profile")
    return value


def manifest(images):
    if set(images) != set(MODULES) | {"frontend"}:
        raise DeliveryError("incomplete image set")
    if any(not re.fullmatch(r"sha256:[0-9a-f]{64}", value) for value in images.values()):
        raise DeliveryError("mutable or invalid image identity")
    services = {}
    database_secrets = {}
    for name, image in images.items():
        frontend = name == "frontend"
        service = {
            "image": image, "pull_policy": "never", "restart": "unless-stopped",
            "user": "101:101" if frontend else "10001:10001", "read_only": True,
            "cap_drop": ["ALL"], "security_opt": ["no-new-privileges:true"],
            "tmpfs": ["/tmp:size=64m,mode=1777"], "pids_limit": 256,
            "mem_limit": "128m" if frontend else "512m", "cpus": 0.75,
            "init": True, "networks": ["web"] if frontend else ["access", "data"],
            "ports": [f"127.0.0.1:{8088 if frontend else MODULES[name]}:8080"],
            "logging": {"driver": "json-file", "options": {"max-size": "5m", "max-file": "3"}},
        }
        if frontend:
            probe = ["CMD", "wget", "-q", "--spider", "http://127.0.0.1:8080/healthz"]
        else:
            service["environment"] = {
                "PORT": "8080", "OIDC_ISSUER_URI": "http://localhost:8081/realms/cac",
                "OIDC_JWK_SET_URI": "http://keycloak:8080/realms/cac/protocol/openid-connect/certs",
                "OIDC_AUDIENCE": "labsphere-api",
            }
            if name in {"equipment-service", "maintenance-service", "calibration-service",
                        "stock-service"}:
                schema = name.removesuffix("-service")
                prefix = schema.upper()
                secret = f"{schema}_db_password"
                service["environment"].update({
                    f"{prefix}_DB_URL": f"jdbc:postgresql://postgres:5432/cac?currentSchema={schema}",
                    f"{prefix}_DB_USER": f"svc_{schema}",
                    f"{prefix}_SECRETS_DIR": "/run/secrets/",
                })
                service["secrets"] = [secret]
                database_secrets[secret] = {"file": f"/srv/labsphere/config/secrets/{secret}"}
            if name in {"maintenance-service", "calibration-service"}:
                service["environment"]["EQUIPMENT_SERVICE_URL"] = "http://equipment-service:8080"
            if name == "api-gateway":
                service["environment"].update({
                    "EQUIPMENT_SERVICE_URL": "http://equipment-service:8080",
                    "MAINTENANCE_SERVICE_URL": "http://maintenance-service:8080",
                    "CALIBRATION_SERVICE_URL": "http://calibration-service:8080",
                    "STOCK_SERVICE_URL": "http://stock-service:8080",
                })
            probe = ["CMD", "bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/8080; "
                     "printf 'GET /actuator/health/readiness HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3; "
                     "head -n 1 <&3 | grep -q ' 200 '"]
        service["healthcheck"] = {
            "test": probe, "interval": "10s", "timeout": "5s", "retries": 18, "start_period": "60s"
        }
        services[name] = service
    return {"name": PROJECT, "services": services,
            "secrets": database_secrets,
            "networks": {
        "data": {"external": True, "name": "labsphere-dev-data"},
        # Internal-only endpoints do not publish host ports on the prepared VM.
        # Keep data internal; dedicated ordinary bridges enable loopback access.
        "web": {"driver": "bridge", "driver_opts": {"com.docker.network.bridge.host_binding_ipv4": "127.0.0.1"}},
        "access": {"driver": "bridge", "driver_opts": {"com.docker.network.bridge.host_binding_ipv4": "127.0.0.1"}}
    }}


def operator_manifest(images):
    """Apply reviewed VM settings after the accepted source's baseline manifest."""
    result = manifest(images)
    services = result["services"]
    if runtime_profile() is not None:
        # Fixed reviewed endpoints; no arbitrary URL, secret value or command in JSON.
        for name in MODULES:
            services[name]["environment"].update({
                "OIDC_ISSUER_URI": "https://172.208.106.244/auth/realms/cac",
                "OIDC_JWK_SET_URI": "http://keycloak:8080/auth/realms/cac/protocol/openid-connect/certs",
            })
        configure_piece_used(result)
    return result


def configure_piece_used(result):
    marker = PIECE_USED_ENABLED
    if not marker.exists() and not marker.is_symlink():
        return
    protected(marker)
    if not marker.is_file() or marker.read_bytes() != b"enabled\n":
        raise DeliveryError("invalid part-use delivery marker")
    for domain in ("maintenance", "stock"):
        secret = f"{domain}_rabbitmq_password"
        path = SERVICE_SECRETS / secret
        if path.is_symlink() or not path.is_file() or path.stat().st_uid != 0 or path.stat().st_mode & 0o022:
            raise DeliveryError("missing or unsafe part-use broker secret")
        service = result["services"][f"{domain}-service"]
        service["environment"].update({
            "PIECE_USED_DELIVERY_ENABLED": "true",
            "RABBITMQ_HOST": "rabbitmq",
            "RABBITMQ_PORT": "5672",
        })
        service["secrets"].append(secret)
        result["secrets"][secret] = {"file": str(path)}


def command(arguments, *, environment=None, output=None, timeout=180):
    try:
        result = subprocess.run(arguments, env=environment, stdout=output or subprocess.PIPE,
                                stderr=output or subprocess.PIPE, timeout=timeout, check=False)
    except (OSError, subprocess.SubprocessError):
        # Rollout timeouts must enter the same recovery path as a nonzero exit.
        raise DeliveryError("external command unavailable or timed out; inspect private operator evidence") from None
    if result.returncode:
        raise DeliveryError("external command failed; inspect private operator evidence")
    return result.stdout.decode("utf-8").strip() if output is None else ""


def scan_image(image, release, cache):
    archive = release / "scan-image.tar"
    command(["docker", "image", "save", "-o", str(archive), image], timeout=300)
    archive.chmod(0o644)  # parent is root-only; container sees only this explicit mount
    try:
        # DB downloads exceed small tmpfs limits. Use only the already-mounted
        # private disk cache for Trivy temporary files, not unbounded RAM tmpfs.
        evidence = release / (image.replace(":", "-") + "-scan.log")
        with evidence.open("wb") as log:
            command(["docker", "run", "--rm", "--user", "10001:10001", "--cap-drop=ALL",
                     "--security-opt=no-new-privileges:true", "--read-only", "--memory=2g", "--cpus=1",
                     "--pids-limit=256", "--tmpfs", "/tmp:rw,size=128m,mode=1777",
                     "--env", "TMPDIR=/cache",
                     "--mount", f"type=bind,src={archive},dst=/image.tar,readonly",
                     "--mount", f"type=bind,src={cache},dst=/cache", TRIVY,
                     "image", "--input", "/image.tar", "--cache-dir", "/cache", "--no-progress",
                     "--scanners", "vuln", "--severity", "HIGH,CRITICAL", "--exit-code", "1",
                     "--format", "json"], output=log, timeout=900)
        summary = release / (image.replace(":", "-") + "-scan.json")
        summary.write_text(json.dumps({"image": image, "scanner": TRIVY,
                                       "blocked_severities": ["HIGH", "CRITICAL"], "passed": True}), encoding="utf-8")
    finally:
        # Only this controller-created archive, never a volume/cache/global prune.
        archive.unlink(missing_ok=True)


def build_images(source, sha, release, cache):
    images = {}
    with (release / "build.log").open("wb") as log:
        for name in list(MODULES) + ["frontend"]:
            tag = f"labsphere/{name}:{sha}"
            dockerfile = "frontend/Dockerfile" if name == "frontend" else "infra/delivery/backend.Dockerfile"
            args = ["docker", "build", "--label", f"org.opencontainers.image.revision={sha}",
                    "--tag", tag, "--file", str(source / dockerfile)]
            if name != "frontend":
                args += ["--build-arg", f"MODULE={name}"]
            args += [str(source)]
            command(args, output=log, timeout=1800)
            image = command(["docker", "image", "inspect", tag, "--format", "{{.Id}}"])
            scan_image(image, release, cache)
            images[name] = image
    return images


def compose(path, *args):
    return command(["docker", "compose", "--project-name", PROJECT, "--file", str(path), *args], timeout=420)


def deploy(images, release, state):
    candidate = release / "compose.json"
    candidate.write_text(json.dumps(operator_manifest(images)), encoding="utf-8")
    current = state / "current.json"
    previous = json.loads(current.read_text()) if current.exists() else None
    if previous:
        valid_sha(previous["sha"])
    if previous is None:
        existing = command(["docker", "ps", "-a", "--filter", f"label=com.docker.compose.project={PROJECT}",
                            "--format", "{{.ID}}"])
        if existing:
            raise DeliveryError("unmanaged application project already exists")
    compose(candidate, "config", "--quiet")
    try:
        compose(candidate, "up", "-d", "--wait", "--wait-timeout", "360")
    except DeliveryError:
        if previous:
            compose(state / previous["sha"] / "compose.json", "up", "-d", "--wait", "--wait-timeout", "360")
        else:
            compose(candidate, "stop")
        raise DeliveryError("candidate failed; prior release restored or initial candidate stopped")
    next_state = state / "next.json"
    next_state.write_text(json.dumps({"sha": valid_sha(release.name),
                                     "previous_sha": previous["sha"] if previous else None,
                                     "images": images}), encoding="utf-8")
    next_state.replace(current)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise DeliveryError("unexpected authenticated API redirect")


class GitHub:
    def __init__(self, token):
        self.token = token

    def get(self, suffix):
        request = urllib.request.Request("https://api.github.com/repos/" + REPOSITORY + suffix, headers={
            "Authorization": "Bearer " + self.token, "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "LabSphere-main-delivery",
        })
        with urllib.request.build_opener(NoRedirect()).open(request, timeout=30) as response:
            data = response.read(4 * 1024 * 1024 + 1)
            if len(data) > 4 * 1024 * 1024:
                raise DeliveryError("API response size rejected")
            return json.loads(data)

    def main(self):
        return valid_sha(self.get("/git/ref/heads/main")["object"]["sha"])


def protected(path, directory=False):
    info = path.lstat()
    if path.is_symlink() or info.st_uid != 0 or info.st_mode & 0o077:
        raise DeliveryError("operator path must be root-owned and private")
    if directory != path.is_dir():
        raise DeliveryError("unexpected operator path type")


def once():
    if sys.platform != "linux" or os.geteuid() != 0:
        raise DeliveryError("run installed controller as root on prepared Linux VM only")
    protected(STATE, directory=True)
    import fcntl
    lockfile = (STATE / "controller.lock").open("a")
    fcntl.flock(lockfile, fcntl.LOCK_EX | fcntl.LOCK_NB)
    # Keep descriptor alive until this once-only process exits/returns.
    protected(TOKEN.parent, directory=True)
    protected(TOKEN)
    token = TOKEN.read_text().strip()
    if not 20 <= len(token) <= 300 or any(c.isspace() for c in token):
        raise DeliveryError("invalid credential file")
    api = GitHub(token)
    identity = api.get("")
    if identity.get("id") != REPOSITORY_ID or identity.get("default_branch") != "main":
        raise DeliveryError("unexpected repository identity")
    sha = api.main()
    current = STATE / "current.json"
    if current.exists() and json.loads(current.read_text()).get("sha") == sha:
        print("DELIVERY_UNCHANGED " + sha)
        return
    query = urllib.parse.urlencode({"branch": "main", "event": "push", "head_sha": sha, "per_page": 100})
    payload = api.get(f"/actions/workflows/{WORKFLOW_ID}/runs?{query}")
    if payload.get("total_count", 0) > len(payload.get("workflow_runs", [])):
        raise DeliveryError("workflow inventory truncated")
    run = approved_run(payload.get("workflow_runs"), sha)
    if run is None:
        print("DELIVERY_WAITING_FOR_MAIN_CI " + sha)
        return
    verify_jobs(api.get(f'/actions/runs/{run["id"]}/attempts/{run["run_attempt"]}/jobs?per_page=100'))
    release = STATE / sha
    release.mkdir(mode=0o700, exist_ok=True)
    protected(release, directory=True)
    attempted = release / "last-attempt"
    if attempted.exists() and time.time() - attempted.stat().st_mtime < 1800:
        print("DELIVERY_BACKOFF " + sha)
        return
    if shutil.disk_usage(STATE).free < 16 * 1024**3:
        raise DeliveryError("less than16GiB free; operator cleanup required")
    attempted.touch(mode=0o600)
    bare = STATE / "repository.git"
    credential = base64.b64encode(("x-access-token:" + token).encode()).decode()
    git_env = {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", "GIT_TERMINAL_PROMPT": "0",
               "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_COUNT": "2",
               "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader",
               "GIT_CONFIG_VALUE_0": "AUTHORIZATION: basic " + credential,
               "GIT_CONFIG_KEY_1": "core.hooksPath", "GIT_CONFIG_VALUE_1": "/dev/null"}
    if not bare.exists():
        command(["git", "init", "--bare", str(bare)], environment=git_env)
    command(["git", "--git-dir", str(bare), "fetch", "--no-tags", "--depth=1",
             "https://github.com/" + REPOSITORY + ".git", "+refs/heads/main:refs/remotes/origin/main"],
            environment=git_env)
    fetched = command(["git", "--git-dir", str(bare), "rev-parse", "refs/remotes/origin/main"], environment=git_env)
    if fetched != sha:
        raise DeliveryError("main advanced before snapshot; will retry")
    archive = release / "source.tar"
    with archive.open("wb") as output:
        command(["git", "--git-dir", str(bare), "archive", sha], environment=git_env, output=output)
    source = release / "source"
    if source.exists():
        # Never overwrite/re-extract into existing source or follow old workspace links.
        source = release / ("source-" + str(time.time_ns()))
    source.mkdir(mode=0o700)
    extract_source(archive, source)
    cache = STATE / "trivy-cache"
    if cache.is_symlink():
        raise DeliveryError("unsafe scanner cache path")
    cache.mkdir(mode=0o700, exist_ok=True)
    os.chown(cache, 10001, 10001)
    images = build_images(source, sha, release, cache)
    if api.main() != sha:
        raise DeliveryError("main advanced during build; refusing stale deployment")
    deploy(images, release, STATE)
    print("DELIVERY_HEALTHY " + sha)


if __name__ == "__main__":
    os.umask(0o077)
    try:
        once()
    except (DeliveryError, OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError, urllib.error.URLError) as error:
        print("DELIVERY_FAILED " + (str(error) if type(error) is DeliveryError else "operator inspection required"), file=sys.stderr)
        sys.exit(1)
