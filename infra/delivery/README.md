# Main-only source build and private dev delivery on Azure VM

## Maintenance and calibration integration

The delivery manifest connects equipment, maintenance and calibration to their own PostgreSQL
schemas and mounts one database secret per service. Maintenance and calibration resolve the
equipment API on the private Docker network. Both readiness probes include database health.
The gateway sends requests for the declared API paths to fixed internal origins, and each service
checks the JWT and permissions again. The web UI uses same-origin `/api/` through Nginx.

The operator must install the accepted controller revision using the procedure below before
retrying delivery. During the installation window, stop the delivery timer and wait for any
running attempt to finish. Retain a verified backup and the previous release. After restarting
the timer, confirm the new release SHA, both successful Flyway migrations, database readiness,
and authenticated reads through HTTPS for `/api/v1/maintenance-plans` and
`/api/v1/calibration-plans`. Confirm anonymous requests return 401 and service ports stay private.

## Azure equipment environment profile — November5

The reviewed root-private `/etc/labsphere-delivery/runtime.json` can opt into
the fixed `azure-equipment-v1` profile: public HTTPS cac issuer, internal `/auth`
JWKS. The manifest provides the per-service database settings and gateway upstreams. Unknown
profiles/extra fields or unsafe file ownership/permissions fail closed. Absent
profile retains the baseline behavior for offline tests and unprepared hosts.
No credentials or arbitrary commands/URLs are accepted in this JSON. Current-main
identity, CI, image scans and private resource boundaries remain unchanged.

See [identity operator procedure](../identity/README.md). It preserves existing
administrator MFA and prepares live operator files without deploying PR31. An
unchanged recorded main is not redeployed merely because a profile was installed.
The next accepted main uses the installed profile during normal promotion. Keep
future source/controller updates aligned; never overwrite this operator config
from an unreviewed PR or assume a repository merge auto-replaces root code.

## Frontend runtime security repair — November4

After the owner accepted the backend repair, all7 backend images passed the real
VM scans. The frontend scan then blocked8 High/Critical findings in five packages
from the pinned Nginx/Alpine runtime: brotli-libs, curl/libcurl, libexpat and libx11.
These are not the Node build-stage packages or a defect in the friend's UI code.

The frontend Dockerfile retains Node24 and the pinned Nginx line, and upgrades
those runtime packages through the existing signed Alpine repositories with
minimum fixed-version constraints. Unavailable fixes fail the build. It retains
UID101, port8080, existing nginx.conf/CSP and read-only deployment policy; no
untrusted/edge repository, raw internal port or security exception is introduced.

Frontend quality now builds the **complete** final image, parses Nginx as UID101
with read-only root, and runs a disposable network-isolated HTTP/JS/CSS smoke
test with no public ports, dependencies or secrets. Pinned Trivy scans that same
image before merge, preserving High/Critical/exit1/no-ignore gates. A separate
frontend-image-security artifact retains its report. The full VM eight-image
scan remains mandatory after owner acceptance and exact-main CI.

No installed controller replacement is required: the fixed controller already
reads frontend/Dockerfile from the exact accepted source snapshot. This repair
does not adopt PR31's different equipment controller/identity prerequisites.
See [the repair journal](../../docs/journal/2026-11-04-fix-frontend-runtime-image.md).
Source/CI success alone is not live rollout or production acceptance.

This is the requested VM-side build/run pipeline, **not a generic self-hosted
Actions runner**. It is prepared for Ubuntu24.04 on vm-labsphere-dev-01, the
existing persistent disk and existing dependency Compose stack. Actual validation
and activation state are recorded in the task journal; file existence is not
proof that this service is installed, enabled or deployed.

## November 4 delivery diagnosis and runtime-base patch

The November4 investigation found SSH reachable after the owner's NSG edit,
the delivery timer polling, and the old release healthy. New main builds were
blocked before promotion by Trivy's High finding for `libbrotli1`,
[CVE-2026-111497](https://ubuntu.com/security/CVE-2026-111497). This is a container
Ubuntu22.04 package, not the VM host's Ubuntu24.04 package. A green hosted CI
result did not prove the new main was live.

Both backend Dockerfiles now define the same pinned Java21 `runtime-base` stage,
upgrading `libssl3` and `libbrotli1` through signed Ubuntu repositories and asserting
minimum fixed versions3.0.2-0ubuntu1.30 and1.0.9-2ubuntu0.1 respectively. Later
signed versions are allowed. The changed RUN instruction invalidates the former
cached patch layer; nothing disables High/Critical scanning or changes Java21.
Backend quality now builds and scans this actual runtime-base stage before merge,
in addition to Maven/JAR scans. The full eight-image VM scan remains required;
a passing base scan is not a successful application deployment.

Owner acceptance of the patch PR, successful CI on its resulting main SHA and
the normal VM rollout are still necessary. Do not manually copy developer files
into live containers or erase retry markers to hide the failure. See the
[dated delivery/team checkpoint](../../docs/reports/2026-11-04-delivery-and-team-changes.md)
and [fix journal](../../docs/journal/2026-11-04-fix-brotli-runtime-delivery.md).

## Why this design

The private repository allows teammates to push workflows on their own branches.
A repository-scoped self-hosted runner on the application VM would let such a
workflow target the host; a runner label or a main-only condition in our workflow
does not prevent another workflow doing so. The fixed VM controller instead pulls
only the repository's `main` and checks its exact successful push CI first.
No GitHub workflow has a VM SSH key, Docker socket or deployment privilege.

Accepted main commit -> GitHub-hosted CI -> VM timer -> exact main source snapshot
-> VM Docker builds/tests -> image vulnerability scans -> application health ->
record current release. This is automatic once configured, without another
manual approval after the owner's protected-main merge.

The timer checks two minutes after each completed poll (plus up to15s jitter).
It is not an instantaneous webhook and coalesces intermediate commits: only the
latest still-current main revision deploys. A new main revision whose CI is
pending/failed/skipped is not deployed. Failed attempts back off30minutes.
The existing23:00 VM auto-shutdown means no builds/services while the VM is off;
starting the VM resumes its timer and restart policies. No uptime guarantee.

## Source and trust boundaries

- Repository ID1418870313 and workflow ID385551417 (`.github/workflows/ci.yml`)
  are pinned to this repository; main branch identity is checked from GitHub.
- Only successful `push` runs on `main`, correct head repository/SHA and the
  latest attempt qualify. Require four distinct successful jobs: Backend quality,
  Frontend quality, Platform safety and Secret scan. Missing, duplicate, partial
  or skipped evidence fails closed. PR/manual/fork workflow runs are insufficient.
- Root-only controller/token/state, installed outside the checkout. Git hooks
  and user/global credential config are disabled; clone auth exists only in the
  Git subprocess environment, never in remote URL, saved config, image or build
  environment. Do not enable Git tracing or print request headers.
- Fetch only main into a root-only bare cache, export the exact approved SHA,
  reject unsafe tar members/links/traversal/oversize input, and recheck main before
  deployment. No arbitrary branch, SHA, repository, shell-command or PR trigger
  can be supplied remotely. The controller is not auto-updated from main: an
  operator reviews and installs later controller updates separately.
- Accepted main is trusted code. Docker access by the root controller is powerful;
  a Dockerfile/container escape or malicious accepted main can compromise the VM.
  Keep owner review, branch controls, daemon/kernel patches and image scans active.
  This single dev host is not an isolated production build farm.

## One-time GitHub configuration (owner, in browser)

GitHub Settings -> Developer settings -> Personal access tokens -> Fine-grained
tokens -> Generate new token. Resource owner LahsenAitOiahmane; select **only
LabSphere**, name `labsphere-vm-read`, expiry30days (record expiry privately).
Repository permissions: **Contents Read-only**, **Actions Read-only**; Metadata
read is automatic. No Contents/Actions write, Administration, Workflows, Secrets,
Deployments, account-wide access or classic full-repo token is needed. Do not use
the owner's existing CLI/admin token or VM SSH private key. A separately managed
short-lived GitHub App identity can replace this operational token later.

Never paste a credential into chat, Jira, PRs, shell command arguments or Git.
Keep the generated token private and enter it interactively on the VM only after
the controller install is reviewed. It is not a GitHub Actions secret, so no
environment secrets/paid environment protection feature is required here.

## Install and private token entry (proposed operator commands)

Use reviewed files from the accepted baseline, or an explicitly reviewed operator
transfer; do not run arbitrary scripts from a developer PR as root. These commands
are instructions, not a claim they have already been executed.

```bash
sudo bash /path/to/reviewed/infra/delivery/install.sh
```

Installer verifies Linux prerequisites/persistent mounts, installs only controller
and systemd units, backs up existing regular root-owned files once, and does not
enable the timer, alter dependency services, generate a token or deploy anything.
On first install it creates root-only `/etc/labsphere-delivery`,
`/opt/labsphere-delivery`, `/srv/labsphere/delivery`.
It also provisions root-owned0700 `docker-config` and `docker-config/buildx`
inside that persistent state directory, rejecting symlinks or unexpected owners.
Both installer and systemd service set `DOCKER_CONFIG` and `BUILDX_CONFIG` to
these paths. The hardened service cannot write `/root/.docker`; interactive
operator builds alone do not test this systemd boundary. Keep ProtectHome=true,
ProtectSystem=strict and the existing narrow ReadWritePaths; do not make /root
writable or copy a personal Docker credential directory into the service state.

After correcting an operator configuration failure, first stop the timer and
confirm the service is inactive before installing reviewed changes. Preserve
the failed build log. A deliberate early retry may archive only that exact
release's last-attempt marker after verifying current main/CI, rather than
disabling the general30-minute backoff or bypassing any source/scan gate. Do not
alter another release or touch markers while a delivery is running. Restart the
timer after installation and validate through the actual systemd service.

In your own interactive SSH terminal (not a captured/chat session):

```bash
sudo /opt/labsphere-delivery/configure-token.sh
sudo systemctl start labsphere-delivery.service
sudo journalctl -u labsphere-delivery.service -n 15 --no-pager
```

If a token was ever pasted in chat or a ticket, revoke it first; enter a newly
generated replacement, not the exposed credential. The helper enforces a private
interactive terminal, disables shell tracing and atomically replaces a root-only
credential file. It does not print or send the credential anywhere.
Typing/pasting at the hidden prompt is not recorded in shell history. Do not type
the token as a literal command, run with shell tracing, or share terminal capture.
Check only safe result markers. An old main without the foundation CI will print
`DELIVERY_WAITING_FOR_MAIN_CI`; that is not deployment success. A missing token
causes the systemd condition to skip execution, not a healthy deployment.

After authenticated preflight is confirmed and the owner accepts the delivery:

```bash
sudo systemctl enable --now labsphere-delivery.timer
sudo systemctl list-timers labsphere-delivery.timer --no-pager
```

No new Azure role, NSG ingress range, public port, VM SKU, registry, storage account
or paid runner is required. Existing inbound SSH remains operator-only; GitHub-
hosted runners never need to SSH to the VM. Outbound GitHub/container-registry/
Maven/npm/Trivy-database access is needed. If endpoints are restricted, allow exact
required destinations via the organization's approved networking policy.

## What builds and runs

`backend.Dockerfile` uses pinned Java21 JDK/JRE bases. It rebuilds the reactor and
runs Maven verify (tests/format/Checkstyle/SpotBugs/module coverage), then packages
the7 service images. Shared build layers are reused; no production DB credentials
or host socket are mounted into builds. Existing frontend Dockerfile builds
React assets into non-root Nginx. Hosted CI is still responsible for the complete
PR/SAST/dependency/differential gates; a Docker build alone is not equivalent.
The build stage installs unzip so Maven's pinned ZIP checksum is checked against
the ZIP even on a minimal Linux image; do not remove/bypass checksum validation.
Build-only apt packages come from the pinned base's configured signed Ubuntu
repositories at build time; this is not a bit-for-bit reproducible offline build.
The pinned runtime base also needs the signed Ubuntu `libssl3` update, with
minimum version3.0.2-0ubuntu1.30 asserted during build. The original base's1.29
package was blocked by the actual image scan for CVE-2026-84782; see
[Ubuntu USN-8847-1](https://ubuntu.com/security/notices/USN-8847-1). Only that
affected runtime package is updated; newer signed versions may be selected.
The same stage also upgrades `libbrotli1` and asserts1.0.9-2ubuntu0.1 or newer
for CVE-2026-111497. Both reusable and delivery runtime recipes share this patch;
offline parity tests guard drift, while CI builds/scans the real base. All
resulting images still require the complete High/Critical scan.

Before changing running apps, each built image is scanned from a saved image tar
by pinned Trivy0.77.0 with High/Critical blockers. Scanner has no Docker socket,
root privileges or host secrets. `TMPDIR=/cache` puts large database/download
temporary files on the existing private persistent scanner cache, not RAM. Both
128MiB and1GiB tmpfs-only attempts failed the real Java DB download; do not solve
this by allocating unbounded RAM. Memory remains bounded at2GiB and general
`/tmp` at128MiB. Persistent scratch/cache usage has the same16GiB pre-build free
space guard and operator retention requirements, not a separate filesystem quota.
This follows [Trivy temporary-space guidance](https://trivy.dev/docs/latest/references/troubleshooting/).
It needs outbound access for its vulnerability
database; this is not the separate offline Semgrep source scan. Per-image pass
summaries record image ID/scanner. Private per-image scan logs retain success or
failure evidence; only the controller-created scan tar is removed.
Scanner failure blocks deployment; no ignore-unfixed or vulnerability allowlist.

The root-installed controller renders Compose itself rather than executing an
arbitrary checkout deployment script/Compose file. It deploys image IDs, not
mutable tags, with non-root users, read-only roots, dropped capabilities, bounded
tmpfs/RAM/CPU/PIDs/log rotation and health checks. No application volumes or VM
credential mounts. Existing `labsphere-dev-data` is external and untouched.
That dependency network remains internal. Separate ordinary `web`(frontend) and
`access`(backends) Docker bridges permit host-loopback publication, with default
binding also set to127.0.0.1. The actual VM's internal-only attachment produced
healthy containers but no reachable host ports, caught by real HTTP checks.
These access bridges allow outbound connectivity; they are not an egress deny
policy or Kubernetes NetworkPolicy. Explicit port bindings still forbid public
application listeners. See [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/).

Host-loopback endpoints: frontend8088, gateway8080, equipment8082, maintenance8083,
calibration8084, stock8085, document8086, notification8087. Access via your private
SSH tunnel, e.g. add `-L 8088:127.0.0.1:8088 -L 8080:127.0.0.1:8080` to the existing
tunnel. No public HTTP/HTTPS exposure, DNS/TLS or application routing is configured
by this pipeline. Don't load real laboratory data into these skeletons.

Backend token issuer stays `http://localhost:8081/realms/cac` for the existing
private dev access. Optional `OIDC_JWK_SET_URI` resolves Keycloak's internal
signing-key endpoint while preserving signature/issuer/audience/expiry checks.
HTTPS issuer/client configuration is mandatory before any public deployment.
Health/startup is not proof of SPA login, real user JWT roles, domain migrations,
API/gateway routing, document adapters or implemented business features.

## Health, rollback, maintenance and cost

Build/scan failure leaves existing apps untouched. Compose health failure restores
the recorded previous image-ID manifest; on failed first deployment only the new
app project is stopped. `current.json` changes atomically only after health.
An unmanaged existing `labsphere-app` project without state blocks takeover.
This is a small dev-host rolling restart, not zero-downtime blue/green delivery.
Shared databases/dependency volumes/secrets are never rolled back or deleted;
future schema migrations need their own reviewed compatibility/backup policy.

Inspect only safe journal status markers and root-only release/build evidence.
Unit tests cover fail-closed approval, source extraction, runtime policy and rollback
commands; real service/container/rollback checks must be recorded separately.
Rollback failure is an error requiring operator action, never a success marker.
Subprocess timeouts/start failures are normalized to the same safe failure type,
so a timed-out rollout also attempts the recorded recovery path. Unit tests cover
that timeout path; actual unhealthy-container recovery is validated separately.
There is no external alert, GitHub deployment-status publisher or24/7 health
monitor yet. Read-only token cannot post GitHub statuses; inspect the VM journal.

Stop automatic delivery without deleting data:

```bash
sudo systemctl disable --now labsphere-delivery.timer
```

Let an in-flight build finish or explicitly stop its service after checking the
current phase; do not stop Docker globally. Rotate the token privately before
expiry, check the timer and successful release after VM reboot, and inspect disk
usage. Controller refuses builds below16GiB free. Source releases/images/caches
are retained and need operator-controlled cleanup; no broad prune/delete runs.
Retain current/previous image IDs and manifests for recovery. A reviewed source
revert merged to main is the preferred normal rollback through the same gates.

No new cloud SKU/license; existing VM/disks/IP keep billing. VM builds and8 app
containers add CPU/RAM/disk use, network downloads and possible startup time.
Backend limits total3.5GiB plus frontend128MiB, in addition to dependencies,
Docker/build/scanner/OS overhead; capacity is not proven merely by these limits.
Hosted CI and Jira events still consume their current allowances. USD50 Azure
alerts are notifications, not a spending cap. Full production signing/SBOM,
disaster recovery, managed identity app adapters, TLS and observability remain
separate acceptance items, not silently declared implemented here.

References: [GitHub runner security](https://docs.github.com/en/actions/reference/security/secure-use),
[fine-grained token permissions](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens),
[Spring JWT/JWK configuration](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html).
