# Portable local dependencies — SCRUM-69

Date: 2026-10-15, Africa/Casablanca. User approved starting the developer-ready
foundation plan. Scope: laptop dependencies/health/safety/CI, not feature code,
Azure deployment, branch synchronization, PR2 merge or production readiness.

## Initial state and commands

- Read AGENTS.md; inspected git status/branch and the operator Compose, realm,
  initialization/entrypoint/verification scripts, frontend/backend defaults,
  current CI, ignore rules and attributes. Preserved prior dirty/untracked journals.
- Get-Command python/py/docker/java/node: Python3.13.5, local Java25.0.1, Node22.18;
  Docker CLI and Compose5.3.1 installed. docker version found no running Linux
  engine at Docker Desktop's npipe. No engine was started/reconfigured.
- Read SCRUM-69's full acceptance/assignee/status. User-approved Azure/ADR-002
  supersedes its old MinIO requirement. Changed title/description explicitly to
  portable PostgreSQL/RabbitMQ/Redis/Keycloak and testable safety criteria;
  preserved assignee, sprint and In Review status. No Done transition.
- Added Jira implementation-start comment10038 explaining local-engine limitation,
  planned actual hosted-runner smoke and VM/merge boundaries.
- Consulted official Docker secrets, services and startup-order docs: secret-file
  bind mounts, explicit per-service grants and service_healthy startup ordering.

## Changes and rationale

New infra/local/compose.yaml uses the same four immutable image pins as the VM,
but distinct Compose-generated project resources and local-only secrets. Reuses
existing read-only init/entrypoint/realm sources rather than fork their logic.
All published endpoints bind127.0.0.1, including service DB/cache/AMQP ports needed
by host-run developers. This single local bridge permits normal outbound traffic;
it is not the VM's internal/private network or a production topology.

Standard-library Python helper dev.py: init/config/doctor/up/verify/status/down,
strict labsphere-local project namespace, local Docker endpoint/context validation,
safe configuration checks, random per-project64-hex credentials and no implicit
rotation. Runtime cache .labsphere-local is ignored, with private directories and
explicit Windows DACLs. No password output or credential command-line argument.
Positive/negative DB/Redis authentication, DB roles/schema isolation, RabbitMQ
HTTP and Keycloak discovery/roles/PKCE checks must pass for success.

Normalized Compose validation rejects wrong project identity, unpinned images,
non-loopback publishing, external/shared resources, non-local secret sources,
privileged/host networking and unexpected/writable host bind mounts. Existing
project containers/volumes/networks must have expected ownership labels before
operations proceed. down never requests volume removal; no reset/prune command.
HTTP verification bypasses proxies, refuses redirects and holds auth only in memory.

Added21 safety/unit tests with disposable fixtures. Existing runtime archive
guard's7 tests remain unchanged and pass. CI's existing required Platform safety
job now includes local bootstrap tests plus fresh startup, functional verification,
down/up with retained data and exact-project cleanup. Timeout increased to20min
for downloads/startup/restart; other required check names/gates remain unchanged.
No PR deployment credentials, VM runner, real data or secret/artifact upload added.

Added laptop README and root onboarding link. Corrected obsolete operator-guide
Blob/admin text using existing verified journals; no live VM account/config change.
Azure Blob adapter/real SPA login/domain persistence remain separate work.

## Local validation and encountered problems

python -B -m unittest discover -s infra/local -p test_*.py:21 tests,18 pass and3
explicit Windows skips (POSIX modes, symlink privilege, POSIX hardlink fixture).
Windows test fixtures mock ACL writes; a separate real init below validates ACLs.
python -B -m unittest discover -s build-config -p test_*.py:7 pass.
Actionlint passed with local ShellCheck/Pyflakes integrations explicitly disabled.
git diff --check passed with existing line-normalization warnings only.

First actual Windows init failed closed before generating secrets: Set-Acl tried
to use unavailable SeSecurityPrivilege. Direct DACL-only .NET persistence worked.
Then Windows PowerShell5 inherited an incompatible security-module lookup from
PowerShell7; eliminated that cmdlet dependency by reading/persisting Access/Owner
sections directly through .NET. No privilege was enabled, no root-workspace/key
ACL relaxed and no remote/VM permission changed. Diagnostic stderr inspection
was restricted to the ACL operation before any credential read.

Real commands after correction:

- python -B infra/local/dev.py --project labsphere-local-validation init: success,
  values not printed; new ignored project-only credentials generated.
- Same project config: LOCAL_CONFIG_VALID; rerun preserved existing valid secrets.
- Get-Acl on that project's secret directory: protected DACL, current owner only,
  FullControl. The helper also applies exact file DACLs, not additive inherited
  reader grants. No admin/elevation request or audit ACL was needed.
- git check-ignore confirms the exact generated secret path is ignored.

The local Linux engine remains stopped. Configuration/unit/Windows-ACL checks
are not Docker Desktop container-start evidence. Actual runtime evidence must
come from the new CI run and, later, a teammate's laptop validation.

## Publication and acceptance gates

Initial implementation commit f8e8d757232229d0c803fc0b5f71311ffecf009d was explicitly
staged (ten scoped files) and normally pushed to lahsen. Source-only redacted
Gitleaks scan found no leaks. Updated Jira with implementation/local evidence,
receipt10039, and initial run links38813034368/38813029833. Platform safety on
the PR run has already passed real fresh Linux startup and a down/up verification;
other jobs were still running when this intermediate observation was made.

Self-review follow-up strengthens two claims before acceptance: normalized config
now refuses secret symlinks without resolving both sides to the same outside
target, and a CI-only persistence probe inserts one synthetic row in a new,
allowlisted local_bootstrap_ci schema. It refuses execution outside GitHub CI or
the numeric unique CI project namespace, refuses an existing probe schema, then
recreates containers and checks that exact row plus in-memory credential hashes.
No DROP, real data access, volume-delete or secret output. New tests cover the
guard and secret redirect:23 Windows tests,19 pass/4 explicit platform skips;
all23 are expected to execute on Linux. Record actual CI outcome separately.

Stage only the known implementation/docs paths and this journal. Preserve prior
uncommitted journal changes. Commit/push normally on lahsen; PR2 remains open.
Record actual CI results/failures rather than treating source existence as success.
Do not mark SCRUM-69 Done until reviewed acceptance and actual startup evidence.

## Cost, cleanup, rollback and next steps

No Azure/resource/paid-plan change. Local images/volumes consume developer disk/RAM;
hosted startup/restart tests increase private CI minutes/downloads. No paid limits
enabled or exact bill queried. The ignored validation project's small credentials
remain locally; no Docker containers/volumes were created on this Windows host.

Developer shutdown uses the helper down, preserving data/secrets. No real volume
was deleted. CI cleanup targets its unique labsphere-local-ci-run-attempt project;
runner disposal removes ephemeral storage. Never use the VM bootstrap or a global
prune for laptop recovery. Revert source changes through the normal PR process
if requested; do not overwrite existing database credentials/volumes as rollback.

Next: verify real hosted Linux startup/restart, fix failures without weakening
checks, update Jira evidence and hand off remaining OS/owner acceptance honestly.
SCRUM-70 deployment, changed-code coverage71, security73, automation68 and IaC113
are not declared complete by this dependency task. No main merge is performed.

## Final hosted validation of implementation 95dd012

Both complete CI runs succeeded with all four required jobs (Backend quality,
Frontend quality, Platform safety and Secret scan):

- PR run: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38813655943
- Push run: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38813646959

Commands: gh run view for status/jobs; gh run view with the Platform safety job
and a restricted output filter to inspect test counts and non-secret success
markers. Linux ran all23 helper tests with no skips, plus7 backup safety tests.
All four containers were healthy with loopback-only bindings. Fresh startup and
recreation both emitted LOCAL_VERIFICATION_PASSED. The CI-only persistence probe
emitted LOCAL_PERSISTENCE_VERIFIED: the exact synthetic PostgreSQL row and all
credential fingerprints survived container recreation. Cleanup succeeded.

CodeQL was skipped, not passed; the separate security enablement work remains.
The packaged/dependency scanners in Backend quality passed for these runs; that
does not prove there are no vulnerabilities or complete every security story.

Read-only docker buildx imagetools inspect --raw against the four pinned digests
confirmed linux/amd64 and linux/arm64 manifests for each. This establishes image
availability, not macOS runtime compatibility or an actual ARM startup test.

A subsequent local docker info returned linux: an engine had become available
without this agent starting/reconfiguring Docker Desktop. User then confirmed
starting Docker Desktop's Linux engine. Actual Windows validation:

- python -B infra/local/dev.py --project labsphere-local-validation up: first
  attempt reached its900-second overall timeout after slow initial downloads.
  Images downloaded and containers were starting; no success was claimed.
- docker ps/image ls and health-only inspect/stats: scoped observation without
  credential or application-log output. Host registry HEAD requests returned
  HTTP401 (expected unauthenticated registry response), establishing reachability,
  not proving Docker's download speed or changing proxy/firewall settings.
- Retried the exact same helper up, preserving all existing local state. It
  passed: all four services healthy, loopback bindings verified, and
  LOCAL_VERIFICATION_PASSED for PostgreSQL isolation/auth, Redis auth, RabbitMQ
  API and OIDC roles/PKCE. No image, volume or password reset was used.
- python -B infra/local/dev.py --project labsphere-local-validation down: success.
  docker ps --all filtered by this exact project's label returned no containers;
  its postgres_data and rabbitmq_data named volumes remained. Cached images and
  ignored owner-only credentials also remain. Ports are no longer occupied by
  this validation project. No unrelated containers, network or volumes touched.

Updated the guide with the first-download timeout/retry procedure and actual OS
boundaries. Windows startup is now tested; macOS/ARM startup is still untested.
Posted final CI evidence in SCRUM-69 comment10040 and updated the same comment
with Windows success/cleanup. Status remains In Review for owner acceptance.
Implementation commits are f8e8d75 and95dd012. Main and PR2 merge state remain
unchanged; the final evidence-only documentation follow-up does not deploy.

## Sources

- https://docs.docker.com/compose/how-tos/use-secrets/
- https://docs.docker.com/reference/compose-file/services/
- https://docs.docker.com/compose/how-tos/startup-order/
- https://learn.microsoft.com/en-us/dotnet/api/system.security.accesscontrol.objectsecurity.setsecuritydescriptorsddlform
