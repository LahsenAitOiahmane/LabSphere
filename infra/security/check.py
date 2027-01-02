#!/usr/bin/env python3
"""Security checks on this PC, in one command, without using GitHub Actions minutes.

From the repository root, once the application runs in containers (infra/local/start-all.ps1):
    py -3 infra/security/check.py                  infrastructure files, images, SBOM, E2E
    py -3 infra/security/check.py --full           the same + signature, ZAP, load, backup
    py -3 infra/security/check.py --only zap,load  selected checks

Everything targets local containers. Nothing is uploaded: no registry, no transparency log.
Reports go to .labsphere-local/<project>/checks/<date>/ (ignored by Git).
"""

import argparse
import concurrent.futures
import contextlib
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
sys.path[:0] = [str(HERE), str(HERE.parent / "local"), str(HERE.parent / "observability")]
import apps  # noqa: E402
import backup  # noqa: E402
from dev import LocalError, Project, create_or_check_secret, private_directory, require  # noqa: E402
from simulate import demo_password, sign_in  # noqa: E402

TRIVY = "aquasec/trivy@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36"
ZAP = "zaproxy/zap-stable@sha256:fe2488fefce791fb4cb8588a19b0a3b055f50c66fb6fb729e0f91e3a2c9d88d8"
K6 = "grafana/k6@sha256:3d8e5c7f1d53ec59408c2ffbd9943602a0985ffcbd4a2430ec00f3ffca89796e"
COSIGN = "gcr.io/projectsigstore/cosign@sha256:68839b7f13dac5a6744a5d8818e984dd39183374e37855c19e14d623d9bc9037"
FRONTEND = "labsphere/frontend:local"
IMAGES = [f"labsphere/{service}:local" for service in apps.SERVICES] + [FRONTEND]
CACHE = "labsphere-trivy-cache"
SCAN_LIMIT_MINUTES = 5
DEFAULT = ("iac", "images", "e2e")
FULL = ("iac", "images", "sign", "e2e", "zap", "load", "backup")


class Checks:
    def __init__(self, project, output):
        self.project = project
        self.output = output
        self.docker = [project.docker, "--context", project.context]
        self.network = project.name + "-apps_services"

    def run(self, *args, timeout=900, env=None, check=True, log=None):
        result = subprocess.run([*self.docker, *args], capture_output=True, text=True, encoding="utf-8",
                                errors="replace", timeout=timeout, check=False, env={**os.environ, **(env or {})})
        if log:
            (self.output / log).write_text(result.stdout + result.stderr, encoding="utf-8")
        if check and result.returncode:
            tail = "\n".join((result.stderr or result.stdout).strip().splitlines()[-5:])
            raise LocalError(f"docker {args[0]} failed ({result.returncode}): {tail}")
        return result

    def image_id(self, image):
        return self.run("image", "inspect", "--format", "{{.Id}}", image).stdout.strip()

    def require_current_containers(self):
        """Testing an old container would prove nothing about the current sources."""
        for service in apps.SERVICES:
            running = self.run("ps", "--quiet", "--filter",
                               f"label=com.docker.compose.project={self.project.name}-apps",
                               "--filter", f"label=com.docker.compose.service={service}").stdout.strip()
            require(bool(running), f"{service} is not running: start infra/local/start-all.ps1 first.")
            container = json.loads(self.run("inspect", running).stdout)[0]
            # The manifest is the content; .Image may be an index that also holds build metadata.
            image = (container.get("ImageManifestDescriptor") or {}).get("digest") or container["Image"]
            require(image == self.image_id(f"labsphere/{service}:local"),
                    f"{service} runs an older image: restart infra/local/start-all.ps1.")

    # -- checks: each returns one sentence, or raises LocalError -------------------------------
    def iac(self):
        mounts = []
        for path in ("infra", "backend/Dockerfile", "frontend/Dockerfile"):
            mounts += ["-v", f"{REPO / path}:/src/{path}:ro"]
        report = "infrastructure.json"
        self.run("run", "--rm", *mounts, "-v", f"{self.output}:/out", TRIVY, "config", "--quiet",
                 "--format", "json", "--output", f"/out/{report}", "/src")
        results = json.loads((self.output / report).read_text(encoding="utf-8")).get("Results", [])
        require(len(results) >= 5, "The scan did not find the expected Dockerfiles.")
        blocking = [f"{r['Target']} {m['ID']}" for r in results for m in r.get("Misconfigurations", [])
                    if m["Severity"] in ("HIGH", "CRITICAL")]
        require(not blocking, "High/Critical: " + ", ".join(blocking))
        return f"{len(results)} fichiers, 0 défaut High/Critical"

    def scan_image(self, image):
        name = image.split("/")[1].split(":")[0]
        with tempfile.TemporaryDirectory() as directory:
            # An archive avoids giving the scanner access to the Docker socket.
            self.run("save", "--output", str(Path(directory) / "image.tar"), image)
            self.run("run", "--rm", "-v", f"{directory}:/scan:ro", "-v", f"{self.output}:/out",
                     "-v", f"{CACHE}:/root/.cache/trivy", TRIVY, "image", "--quiet", "--scanners", "vuln",
                     "--skip-db-update", "--skip-java-db-update", "--cache-backend", "memory",
                     "--list-all-pkgs", "--format", "json", "--output", f"/out/{name}.json",
                     "--input", "/scan/image.tar")
        self.run("run", "--rm", "-v", f"{self.output}:/out", TRIVY, "convert", "--quiet",
                 "--format", "cyclonedx", "--output", f"/out/{name}.sbom.json", f"/out/{name}.json")
        results = json.loads((self.output / f"{name}.json").read_text(encoding="utf-8"))["Results"]
        packages = sum(len(r.get("Packages", [])) for r in results)
        require(packages > 10, f"{name}: the scanner found almost no component.")
        found = [v["VulnerabilityID"] for r in results for v in r.get("Vulnerabilities", [])
                 if v["Severity"] in ("HIGH", "CRITICAL")]
        return name, packages, found

    def images(self):
        print("    construction des images (rapide si rien n'a changé)", flush=True)
        helper = apps.Apps(self.project)
        built = helper.run_quiet("build")
        require(built == 0, "Image build failed: run infra/local/apps.py build to see why.")
        self.run("build", "--quiet", "-f", str(REPO / "frontend/Dockerfile"), "-t", FRONTEND, str(REPO),
                 env=apps.STABLE_BUILD)
        for option in ("--download-db-only", "--download-java-db-only"):
            self.run("run", "--rm", "-v", f"{CACHE}:/root/.cache/trivy", TRIVY, "image", "--quiet", option)
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            scans = list(pool.map(self.scan_image, IMAGES))
        for name, packages, found in scans:
            print(f"    {name}: {packages} composants, {len(found)} High/Critical")
        bad = [f"{name} ({', '.join(sorted(set(found))[:5])})" for name, _, found in scans if found]
        require(not bad, "High/Critical: " + "; ".join(bad))
        return f"{len(scans)} images, 0 faille High/Critical, {len(scans)} SBOM CycloneDX"

    def sign(self):
        """Signs the list of image digests and SBOM hashes, so a later change is detectable."""
        content = {}
        for image in IMAGES:
            sbom = self.output / (image.split("/")[1].split(":")[0] + ".sbom.json")
            require(sbom.is_file(), "No SBOM in this run: add the images check.")
            content[image] = {"image": self.image_id(image), "sbom_sha256": hashlib.sha256(sbom.read_bytes()).hexdigest()}
        (self.output / "release.json").write_text(json.dumps(content, indent=2) + "\n", encoding="utf-8")
        keys = self.project.runtime / "signing"
        private_directory(keys)
        create_or_check_secret(keys / "password")
        env = {"COSIGN_PASSWORD": (keys / "password").read_text(encoding="ascii").strip()}
        cosign = ("run", "--rm", "--network", "none", "--user", "0:0", "-e", "COSIGN_PASSWORD",
                  "-v", f"{self.output}:/out", "-v", f"{keys}:/keys", "-w", "/keys", COSIGN)
        if not (keys / "cosign.key").exists():
            self.run(*cosign, "generate-key-pair", env=env)
        # No transparency log: nothing about this project is published.
        self.run(*cosign, "sign-blob", "--yes", "--key", "/keys/cosign.key", "--tlog-upload=false",
                 "--output-signature", "/out/release.sig", "/out/release.json", env=env)
        shutil.copyfile(keys / "cosign.pub", self.output / "cosign.pub")
        verify = (*cosign, "verify-blob", "--key", "/out/cosign.pub", "--insecure-ignore-tlog=true",
                  "--signature", "/out/release.sig")
        self.run(*verify, "/out/release.json", env=env)
        altered = self.output / "altered.json"
        altered.write_text(json.dumps(content) + " ", encoding="utf-8")
        refused = self.run(*verify, "/out/altered.json", env=env, check=False).returncode != 0
        altered.unlink()
        require(refused, "A modified file passed the signature check.")
        return f"{len(content)} images et SBOM signés, modification détectée"

    def e2e(self):
        self.require_current_containers()
        node = shutil.which("node")
        require(bool(node), "Node.js is required for the browser journeys.")
        env = {**os.environ, "LABSPHERE_LOCAL_PROJECT": self.project.name}
        if os.name == "nt":
            env.setdefault("E2E_BROWSER_CHANNEL", "msedge")
        result = subprocess.run([node, "e2e/run-all.mjs"], cwd=REPO / "frontend", env=env, capture_output=True,
                                text=True, encoding="utf-8", errors="replace", timeout=900, check=False)
        (self.output / "e2e.txt").write_text(result.stdout + result.stderr, encoding="utf-8")
        score = re.search(r"(\d+)/(\d+) parcours réussis", result.stdout)
        require(score is not None, "The browser journeys did not finish: see e2e.txt.")
        failed = [line[6:].strip() for line in result.stdout.splitlines() if line.startswith("ÉCHEC")]
        require(result.returncode == 0 and not failed, f"{score[0]}; échecs : {', '.join(failed)}")
        return score[0]

    def token(self, username):
        keycloak = f"http://127.0.0.1:{self.project.ports['LABSPHERE_LOCAL_KEYCLOAK_PORT']}"
        token = sign_in(keycloak, username, demo_password(self.project, username))
        require(token is not None, f"{username} could not sign in.")
        return token

    def zap_report(self, name):
        report = json.loads((self.output / name).read_text(encoding="utf-8"))
        alerts = [alert for site in report["site"] for alert in site["alerts"]]
        for alert in sorted(alerts, key=lambda item: -int(item["riskcode"])):
            if int(alert["riskcode"]) >= 2:
                print(f"    {alert['riskdesc']}: {alert['name']} ({alert['count']})")
        return alerts

    @contextlib.contextmanager
    def api_proxy(self):
        name = self.project.name + "-zap-proxy"
        stop = threading.Event()
        with tempfile.TemporaryDirectory() as directory:
            token = Path(directory) / "token"

            def renew():
                # Least privileged account: the scan must not rewrite the laboratory's demo data.
                token.write_text(self.token("demo-user"), encoding="ascii")

            def keep_fresh():
                while not stop.wait(200):
                    renew()

            renew()
            self.run("rm", "--force", name, check=False)
            self.run("run", "--detach", "--rm", "--name", name, "--network", self.network, "--read-only",
                     "--cap-drop", "ALL", "-v", f"{HERE / 'token_proxy.py'}:/proxy.py:ro",
                     "-v", f"{directory}:/token:ro", "-v", f"{self.output}:/out", "--entrypoint", "python3", ZAP,
                     "-B", "/proxy.py", "api-gateway", "8080", "/token/token", "/out/zap-api-answers.json")
            threading.Thread(target=keep_fresh, daemon=True).start()
            try:
                yield name
            finally:
                stop.set()
                self.run("rm", "--force", name, check=False)

    def zap(self):
        self.require_current_containers()
        site = self.project.name + "-zap-site"
        zap = ("run", "--rm", "--network", self.network, "-v", f"{self.output}:/zap/wrk:rw")
        self.run("rm", "--force", site, check=False)
        self.run("run", "--detach", "--rm", "--name", site, "--network", self.network, "--read-only",
                 "--tmpfs", "/tmp", "--cap-drop", "ALL", self.image_id(FRONTEND))
        try:
            print("    site web : analyse passive", flush=True)
            self.run(*zap, ZAP, "zap-baseline.py", "-t", f"http://{site}:8080", "-I", "-J", "zap-site.json",
                     "-r", "zap-site.html", log="zap-site.txt")
        finally:
            self.run("rm", "--force", site, check=False)
        contract = (REPO / "docs/api/labsphere-openapi.yaml").read_text(encoding="utf-8")
        (self.output / "openapi.yaml").write_text(contract, encoding="utf-8")
        print(f"    API : attaques réelles pendant {SCAN_LIMIT_MINUTES} minutes au plus", flush=True)
        with self.api_proxy() as proxy:
            self.run(*zap, ZAP, "zap-api-scan.py", "-t", "/zap/wrk/openapi.yaml", "-f", "openapi", "-I",
                     "-J", "zap-api.json", "-r", "zap-api.html", "-O", f"http://{proxy}:8090",
                     "-z", f"-config scanner.maxScanDurationInMins={SCAN_LIMIT_MINUTES}",
                     timeout=1500, log="zap-api.txt")
            time.sleep(2)  # The proxy writes its counters every second.
        counted = json.loads((self.output / "zap-api-answers.json").read_text(encoding="utf-8"))["answers"]
        answers = {int(key) if key.isdigit() else key: value for key, value in counted.items()}
        require(answers.get(200, 0) >= 50, f"ZAP hardly reached the API: {answers}")
        lost = answers.get("unanswered", 0) / sum(answers.values())
        require(lost < 0.05, f"{lost:.0%} of the attacks got no answer: see zap-api-answers.json.")
        alerts = self.zap_report("zap-site.json") + self.zap_report("zap-api.json")
        errors = sum(count for status, count in answers.items() if status != "unanswered" and status >= 500)
        risks = [sum(int(a["riskcode"]) == level for a in alerts) for level in (3, 2, 1)]
        summary = f"{sum(answers.values())} requêtes, {risks[0]} High, {risks[1]} Medium, {risks[2]} Low, {errors} erreurs 5xx"
        require(risks[0] == 0 and errors == 0, summary)
        return summary

    def load(self):
        self.require_current_containers()
        users = ("demo-equipment-director", "demo-quality", "demo-pole-manager", "demo-equipment-technician")
        # Names only on the command line; the short-lived tokens stay in the environment.
        env = {"TOKENS": ",".join(self.token(user) for user in users)}
        result = self.run("run", "--rm", "--network", self.network, "--user", "0:0", "-e", "TOKENS",
                          "-v", f"{HERE / 'load.js'}:/load.js:ro", "-v", f"{self.output}:/out",
                          K6, "run", "--quiet", "/load.js", env=env, check=False, log="load.txt")
        metrics = json.loads((self.output / "load.json").read_text(encoding="utf-8"))["metrics"]
        p95 = metrics["http_req_duration"]["values"]["p(95)"]
        errors = metrics["http_req_failed"]["values"]["rate"]
        requests = metrics["http_reqs"]["values"]["count"]
        summary = f"50 utilisateurs, {requests:.0f} requêtes, p95 {p95:.0f} ms, {errors:.2%} d'erreurs"
        require(result.returncode == 0, summary + " (objectif : p95 < 500 ms et erreurs < 1 %)")
        return summary

    def backup(self):
        store = backup.Store(self.project)
        archive = store.create()
        return store.verify(archive)


def report(output, project, results):
    commit = subprocess.run(["git", "-C", str(REPO), "describe", "--always", "--dirty"],
                            capture_output=True, text=True, check=False).stdout.strip()
    passed = sum(ok for _, ok, _, _ in results)
    lines = [f"### Contrôles locaux : {passed}/{len(results)} réussis", "",
             f"Version `{commit}`, {datetime.datetime.now():%Y-%m-%d %H:%M}, projet `{project.name}`.", "",
             "| Contrôle | Résultat | Détail | Durée |", "| --- | --- | --- | --- |"]
    lines += [f"| {name} | {'OK' if ok else '**ÉCHEC**'} | {detail.replace('|', '/')} | {seconds:.0f} s |"
              for name, ok, detail, seconds in results]
    (output / "summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n" + "\n".join(lines))
    print(f"\nRapports : {output}\nRésumé à coller dans la pull request : summary.md")
    return passed == len(results)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--project", default="labsphere-local-uca")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--full", action="store_true", help="every check, about 15 minutes")
    group.add_argument("--only", help="comma-separated: " + ",".join(FULL))
    args = parser.parse_args()
    selected = FULL if args.full else tuple(args.only.split(",")) if args.only else DEFAULT
    if not set(selected) <= set(FULL):
        parser.error("unknown check; choose among " + ",".join(FULL))
    try:
        project = Project(args.project)
        project.check_marker()
        project.select_docker()
        output = project.runtime / "checks" / f"{datetime.datetime.now():%Y%m%d-%H%M%S-%f}"
        output.mkdir(parents=True)
        checks = Checks(project, output)
    except (LocalError, OSError) as error:
        print(error, file=sys.stderr)
        raise SystemExit(1) from None
    results = []
    for name in selected:
        print(f"==> {name}", flush=True)
        began = time.monotonic()
        try:
            ok, detail = True, getattr(checks, name)()
        except (LocalError, subprocess.TimeoutExpired, OSError, ValueError, KeyError) as error:
            ok, detail = False, " ".join(str(error).split())[:400]
        results.append((name, ok, detail, time.monotonic() - began))
        print(f"    {'OK' if ok else 'ÉCHEC'}: {detail}", flush=True)
    raise SystemExit(0 if report(output, project, results) else 1)


if __name__ == "__main__":
    main()
