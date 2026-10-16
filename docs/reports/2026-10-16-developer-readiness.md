# LabSphere developer readiness and review acceptance

Date: 2026-10-16, Africa/Casablanca. Audience: owner and development team.
Scope: current review issues/S0, developer handoff and requested Azure delivery.
This report uses the status-report skill to distinguish acceptance evidence from
implementation, historical plans and future deployment claims. Confluence copy
offered; destination space has not been supplied, so none is silently published.

## Current assessment

Portable local dependencies and the Java21/Boot4 + React source foundation are
usable for feature development. Main is not yet that foundation: PR2 remains
unmerged; teammates must not assume they already received it. The newest delivery
code had a push coverage failure, corrected with an added behavioral test.
Candidate d646ef5 passes all four required push and PR CI jobs. Subsequent actual
VM image scanning found an OS-level OpenSSL issue; the package fix and scanner
scratch correction require a new candidate scan and fresh CI. Do not merge/synchronize until the exact final
head is green and the owner accepts it. No destructive synchronization is allowed.

Azure dependencies are healthy after the user started the VM. The new application
delivery controller is installed but timer disabled; authenticated API preflight
passed and correctly waits for qualifying main CI. Real runtime delivery acceptance
is not complete. No public application, HTTPS,
domain features or production readiness is implied by working cloud dependencies.

## In Review acceptance decisions

| Issue | Decision | Evidence / remaining requirement |
| --- | --- | --- |
| SCRUM-67 | Done | Actual owner-only branch rules, approved main PR/CI controls, CODEOWNERS/conventions re-read; stale local review payload corrected to live0-peer policy |
| SCRUM-71 | Done | Differential80% gate, failing fixtures and actual PR38/42 coverage, full real CI on original accepted implementation; new delivery regression was correctly blocked |
| SCRUM-73 | Done | Approved pinned offline Semgrep engine/fixtures/source scan, required Gitleaks/Trivy/npm gates and real CI proof; CodeQL remains skipped, no exhaustive-security claim |
| SCRUM-70 | Keep In Review | Image source build now works on Azure with checksum enforcement; actual deployed health200 and JSON logs still need proof |
| SCRUM-74 | Keep In Review | Realm/roles/discovery/admin safety verified, but actual application OIDC login/JWT roles issuance still unproven |

Owner explicitly requested Done only for completed criteria, which authorized
the67/71/73 transitions. This is acceptance of those bounded stories, not a merge
of PR2 or a waiver of other story criteria. SCRUM-69 was already Done. Test task114
is not a story/feature and stays outside sprints; negative-test manual preparation
currently leaves it In Progress, not evidence the positive automation was undone.

S0 at this checkpoint: ten issues, seven Done(67/69/71/109-112),70 In Review,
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
trust/cost limits, private token entry and operator rollback. It is not yet armed.

Manual GitHub configuration: a fine-grained token for only LabSphere with
Contents-read/Actions-read, entered only through the VM's private hidden prompt.
An exposed token must be revoked/replaced, never reused. No administrator token,
GitHub deployment secret, public SSH allowlist expansion or paid runner required.
Private-repo API read access passed; actual main build/run must pass before Done
for delivery. Owner revocation of the previously exposed credential remains
unverified; the credential must not be reused.

## Safe main/branch handoff sequence

1. Publish only reviewed fixes/docs; all four required jobs plus metadata checks
   must pass on the exact intended PR head. Run containers/health and record limits.
2. Owner inspects PR2 and explicitly accepts/merges it. Do not bypass failed gates,
   force-push main, or merge simply to make this report appear complete.
3. Observe main push CI, then the configured VM controller's exact-SHA build,
   scan/health/rollback evidence. Only then claim automatic dev delivery works.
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
library verify,62 build-policy and14 delivery tests pass. VM initial checksum
failure/repaired Docker source build are documented, not concealed. Latest hosted
and deployment results are appended when available.

The new image gate first exposed insufficient scanner temporary space; database
scratch now uses the existing private persistent scanner cache. Once scanning
completed, it blocked HIGH CVE-2026-84782 in the runtime base's libssl3. A signed
package update/minimum version assertion is implemented; no finding suppressed.
See [Ubuntu fix](https://ubuntu.com/security/notices/USN-8847-1). Rescan pending;
no application runtime or automated-main success is claimed from earlier CI alone.

No new Azure SKU, cloud role, NSG port or paid scanner/runner. Existing VM/disks/IP
still bill, builds/scans consume CPU/network/disk and CI/Jira use allowances.
USD50 budget alerts are not a cap. Private dev app deployment adds memory/disk
use; limits alone are not measured capacity or an availability guarantee.

Detailed execution/provenance/recovery:
[task journal](../journal/2026-10-16-readiness-review-and-azure-delivery.md).
Current VM candidate/authentication/runtime continuation:
[validation journal](../journal/2026-10-16-vm-candidate-runtime-validation.md).
