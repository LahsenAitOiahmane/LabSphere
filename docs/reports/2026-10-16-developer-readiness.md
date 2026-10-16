# LabSphere developer readiness and review acceptance

Date: 2026-10-16, Africa/Casablanca. Audience: owner and development team.
Scope: current review issues/S0, developer handoff and requested Azure delivery.
This report uses the status-report skill to distinguish acceptance evidence from
implementation, historical plans and future deployment claims. Confluence copy
offered; destination space has not been supplied, so none is silently published.

## Current assessment

Portable local dependencies and the Java21/Boot4 + React source foundation are
usable for feature development. Owner merged PR2: main is now
c653c81fb6e38bfd1a3bb56c4b2b57daa1ef1d3a. Its push CI38958156343 passed all four
required jobs. Teammate branches were not synchronized by this assistant;
inspect current divergence and preserve developer changes before normal merges.

The first actual hardened-service build exposed a Docker client state-path
defect despite successful interactive candidate tests. Owner approved the repair:
private DOCKER_CONFIG/BUILDX_CONFIG under persistent delivery state, with unchanged
ProtectHome/ProtectSystem and narrow writable path.19 offline tests pass on
Windows/Linux; actual installer refuses a running/activating service and unsafe
directory fixtures. Repair is installed on VM but its source PR still needs
owner review/merge so future installations from main retain the correction.

Actual accepted-main service build/scan/deploy succeeded at21:18:20 Casablanca;
all8 runtime images pass High/Critical scans and all8 app containers are healthy.
Each backend health/liveness/readiness returns200/UP, emits JSON ECS logs and
rejects unauthenticated API requests401; frontend200. Container image identities
and revision labels match recorded main exactly. Next naturally scheduled poll
21:20:36 returned DELIVERY_UNCHANGED without restarting the apps. Four existing
dependency containers/data remain intact. No public app exposure, HTTPS, real
user OIDC, implemented business features or production-readiness claim.

## In Review acceptance decisions

| Issue | Decision | Evidence / remaining requirement |
| --- | --- | --- |
| SCRUM-67 | Done | Actual owner-only branch rules, approved main PR/CI controls, CODEOWNERS/conventions re-read; stale local review payload corrected to live0-peer policy |
| SCRUM-71 | Done | Differential80% gate, failing fixtures and actual PR38/42 coverage, full real CI on original accepted implementation; new delivery regression was correctly blocked |
| SCRUM-73 | Done | Approved pinned offline Semgrep engine/fixtures/source scan, required Gitleaks/Trivy/npm gates and real CI proof; CodeQL remains skipped, no exhaustive-security claim |
| SCRUM-70 | Done | Actual VM source build, seven backend health/liveness/readiness200/UP, ECS JSON runtime logs and unauthenticated401; frontend200, eight scans and real recovery passed; acceptance comment10057 |
| SCRUM-74 | Keep In Review | Realm/roles/discovery/admin safety verified, but actual application OIDC login/JWT roles issuance still unproven |

Owner explicitly requested Done only for completed criteria, which authorized
the67/70/71/73 transitions. This is acceptance of those bounded stories, not a
waiver of other story criteria; the owner separately merged PR2 later. SCRUM-69 was already Done. Test task114
is not a story/feature and stays outside sprints; negative-test manual preparation
currently leaves it In Progress, not evidence the positive automation was undone.

S0 at this checkpoint: ten issues, eight Done(67/69/70/71/109-112),
68 In Progress,113 To Do.73 is Done in S1;74 remains In Review there. Later
changes must be reported from fresh evidence, not these checkpoint counts.

## Jira automation

Selected-repository connection and positive named native rule are verified:
PR3 -> test114 In Review, Automation for Jira changelog and user's green named
run. PR3 closed unmerged. PR4(status already In Review) and PR5(target lahsen)
produced no unexpected state changes and are closed unmerged. Native audit skips
are still needed to conclusively attribute negative filtering, especially an
already-In-Review no-op. No blanket merge -> Done rule is enabled; original
SCRUM-68 completion-policy acceptance remains unresolved. No sprint is closed.

## Requested build/run pipeline on the VM

Fixed VM-side main poller + hosted GitHub CI avoids a repository-scoped privileged
self-hosted runner reachable by workflows in teammates' branches. It fetches only
current main, checks exact successful main-push CI/four required jobs, builds
source on VM, scans each image, uses immutable image IDs/private app endpoints,
waits for health and restores prior images on a failed rollout. Polling coalesces
intermediate commits; two-minute interval, no execution while VM is shut down.
See [delivery runbook](../../infra/delivery/README.md) for real prerequisites,
trust/cost limits, private token entry and operator rollback. Timer is enabled
and active. Actual main-gated service execution and the next scheduled unchanged
poll now pass after the approved operator repair. SCRUM-79 source repair is being
submitted for review; do not mark the story Done merely because the VM is patched
while the reproducible installer correction is not yet accepted into main.

Manual GitHub configuration: a fine-grained token for only LabSphere with
Contents-read/Actions-read, entered only through the VM's private hidden prompt.
An exposed token must be revoked/replaced, never reused. No administrator token,
GitHub deployment secret, public SSH allowlist expansion or paid runner required.
Private-repo API access, authenticated main Git fetch and actual main build/run
passed. Owner explicitly confirmed the exposed credential was revoked and
replaced; personal token settings were not independently inspected. Never reuse
the exposed value or send a replacement in chat.

## Safe main/branch handoff sequence

1. Main foundation PR2 is already accepted/merged and its exact-SHA CI/runtime
   checks pass. Submit the small Docker-state installer repair on lahsen; require
   all four checks and metadata on that final PR head.
2. Owner reviews/merges that repair PR. No peer approval dependency, direct main
   push, force-push or bypass of failed gates. Controller remains separately
   operator-installed, not automatically replaced by a checkout script.
3. Observe main CI and normal unattended deployment/convergence on the next
   accepted change. Keep real health/image/recovery evidence and limits explicit.
4. Each developer fetches main into their own branch and performs a normal merge
   (fast-forward where possible), tests and pushes only that personal branch.
   Inspect divergence/unpushed work first; never reset/force or overwrite conflicts.
   Existing developer-only commits may mean branches contain main without being
   byte-for-byte identical, which is expected and preserves their work.
5. Validate fresh clone/start/test/PR/owner acceptance with a teammate. Real SPA
   OIDC, gateway routing, feature CRUD/forms/search/contracts, domain migrations
   and feature tests remain developer work, not completed by infrastructure.

IaC113, off-VM recovery, production DNS/TLS, signing/SBOM, full observability/ELK,
Kubernetes strategy/execution and operations remain tracked deliverables. Their
existence must not be hidden behind a claim that all S0/production work is done.
Developers can begin local features without waiting for every future production
deliverable, once their accepted main foundation is actually handed off.

## Evidence and cost

Acceptance references: Jira comments10052-10054, hosted original head272eeb7
PR38821960095/push38821952315 and branch-rule readback. Newer85c098e PR CI passes
38833104700 but push38833101130 fails66.67% changed-line coverage, fixed by a
new discovery test without lowering gates. Corrected d646ef5 push38949065671
and PR38949078473 now both pass all four required jobs; metadata38949078599 also
passes. CodeQL38949078670 remains skipped. Local Java21 clean verify and targeted
library verify,62 build-policy and16 delivery tests pass. VM initial checksum
failure/repaired Docker source build are documented, not concealed. Latest hosted
and deployment results are appended when available.

The new image gate first exposed insufficient scanner temporary space; database
scratch now uses the existing private persistent scanner cache. Once scanning
completed, it blocked HIGH CVE-2026-84782 in the runtime base's libssl3. A signed
package update/minimum version assertion is implemented; no finding suppressed.
See [Ubuntu fix](https://ubuntu.com/security/notices/USN-8847-1). Exact ed88f97
images all pass scans, and actual runtime/recovery succeeds with the corrected
operator manifest. Push38950624346 and PR38950631794 both pass all four jobs;
metadata38950631837 passes, CodeQL38950631849 skipped. Later controller changes
normalize subprocess timeout recovery and provide actual reachable loopback
networks;16 Windows/Linux tests pass. Inspect current PR2 checks for final CI.

No new Azure SKU, cloud role, NSG port or paid scanner/runner. Existing VM/disks/IP
still bill, builds/scans consume CPU/network/disk and CI/Jira use allowances.
USD50 budget alerts are not a cap. Private dev app deployment adds memory/disk
use; limits alone are not measured capacity or an availability guarantee.

Detailed execution/provenance/recovery:
[task journal](../journal/2026-10-16-readiness-review-and-azure-delivery.md).
Current VM candidate/authentication/runtime continuation:
[validation journal](../journal/2026-10-16-vm-candidate-runtime-validation.md).
Post-merge service correction,19 regressions and actual accepted-main runtime:
[repair journal](../journal/2026-10-16-fix-delivery-docker-state.md).
