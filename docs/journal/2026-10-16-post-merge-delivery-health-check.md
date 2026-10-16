# Post-merge CI, delivery and branch health check

Date: 2026-10-16, Africa/Casablanca. Scope: read-only check requested after the
owner merged PR2. No authorization inferred for a fix, rerun or branch update.

## Actual checks, commands and results

- Read `AGENTS.md`, `infra/delivery/delivery.py`, delivery service/installer and
  runbook. `git status --short`: existing untracked prior merge-verification
  journal preserved, no existing files changed. Inspected status-report and
  Azure-validation skill guidance; no Jira project report or Confluence write
  performed. Azure-validation requires an azd plan, but both
  `.azure/deployment-plan.md` and `azure.yaml` are absent. Do not introduce azd,
  infrastructure provisioning or a deployment to perform this read-only check.
- `gh pr view 2 --repo LahsenAitOiahmane/LabSphere --json ...` confirms MERGED
  by owner LahsenAitOiahmane. Main is c653c81fb6e38bfd1a3bb56c4b2b57daa1ef1d3a.
- `gh run list --branch main --workflow ci.yml --event push ...` and
  `gh run view 38958156343 --json status,conclusion,headSha,event,jobs` confirm
  SUCCESS on the exact merged main SHA. All four jobs succeed: Backend quality,
  Frontend quality, Platform safety, Secret scan. This is main-push CI, not the
  earlier PR run or unrelated Dependabot dynamic runs.
- Existing pinned-key SSH to azureuser@172.208.106.244; read only systemd status,
  last delivery journal lines, filtered Docker container status, disk/RAM stats,
  delivery state filenames/sizes, service sandbox properties and short build log.
  No private key/token/config contents or authenticated headers printed.
- `systemctl is-active`: timer active, oneshot service inactive between polls.
  At20:59:08 Africa/Casablanca (19:59:08Z) the automatic delivery failed. Later
  polls report DELIVERY_BACKOFF for c653c81. Inactive/success on a backoff poll
  is not a healthy deployment. `docker ps -a` for project labsphere-app returns
  no containers; no application has been deployed by the main pipeline yet.
- Read only the50-byte private release build.log. Exact error:
  `ERROR: mkdir /root/.docker: read-only file system`.
- `git --git-dir=/srv/labsphere/delivery/repository.git rev-parse
  refs/remotes/origin/main` returns c653c81fb6e38bfd1a3bb56c4b2b57daa1ef1d3a.
  The source archive exists (7,751,680 bytes), proving authenticated source fetch
  and export progressed; failure is at the Docker build CLI, before image scans
  or application startup. No current.json successful-release record exists.
- `systemctl show ...`: ProtectSystem=strict; ReadWritePaths only
  /srv/labsphere/delivery. Service also has ProtectHome=true. Docker's default
  client/build configuration path is outside the allowed writable state. Manual
  candidate tests outside this systemd sandbox did not exercise that boundary.
- All4 dependency containers (PostgreSQL, Redis, RabbitMQ, Keycloak) remain
  healthy. Disk approximately111GiB free, RAM approximately14GiB available,
  no swap. Not a measured load-capacity or production-availability test.

## Remote branch comparison — no synchronization performed

Used `gh api .../compare/main...<branch>`, branch-ref and git-commit/tree reads:

| Branch | Ahead of main | Behind main | Interpretation |
| --- | --- | --- | --- |
| lahsen |23 |1 | Squash-merge ancestry diverges; main and lahsen have identical tree34bc7fbeb69a59ddebc741da0618b50b363df859 |
| sultan |0 |3 | Not synchronized |
| mohamed |0 |3 | Not synchronized |
| anas |0 |3 | Not synchronized |

All three teammate refs point at03c3fa7bf3569909c5abf3532def9f73b7285391.
One redundant git-commit/tree lookup timed out during TLS handshake; branch-ref
and compare results succeeded, and that same commit's tree was already read for
the other two branches. No missing tree result is represented as a successful
separate lookup. No reset, force-push, fetch into local branches or remote writes.

## Diagnosis and proposed fix — NOT executed

Not everything is good yet: merge and CI are good, but automatic deployment is
blocked by the Docker CLI writable-state configuration. Keep SCRUM-79 incomplete;
do not report services live or synchronize branches as if deployment passed.

Proposed implementation: give the systemd service a dedicated root-private
Docker/Buildx configuration directory inside /srv/labsphere/delivery, via
DOCKER_CONFIG (and explicit BUILDX_CONFIG if needed), create/validate directory
ownership/mode through the reviewed installer, add regression coverage and test
the actual hardened systemd path. Preserve ProtectHome/ProtectSystem rather than
making /root writable. Then perform one deliberate retry through the fixed
controller, observing its backoff policy, image scans and all eight health checks.
No bypass of main CI, broad permission grant or suppression of an image finding.

Primary references used to verify the proposed configuration mechanism:
[Docker CLI configuration](https://docs.docker.com/reference/cli/docker/) and
[Buildx configuration paths](https://docs.docker.com/build/building/variables/).
The proposal is not proof a correction has been installed or that retry succeeds.

## Changes, cost, recovery and next steps

Only this new local journal added; not committed or pushed. Prior user-merge
journal preserved. No Jira transitions/comments, Confluence publication, VM
configuration changes, service restarts, workflow reruns, remote branch writes,
new Azure resources or cleanup. Existing automatic retries remain untouched.
No credentials recorded. Existing VM/storage/IP billing and CI allowance use
continue; this check provisions nothing and budget alerts remain not a cap.

No rollback required for read-only diagnostics. Obtain direction to implement
the bounded deployment fix, validate the actual main path, then consider normal
non-destructive main merges into teammate branches. Remaining S0/IaC/OIDC work
from prior acceptance is not declared complete by this operational check.
