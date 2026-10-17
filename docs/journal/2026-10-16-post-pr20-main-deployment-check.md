# Post-PR20 main deployment and readiness check

Date: 2026-10-16, Africa/Casablanca. Check completed approximately21:58 local
(clock tool20:58:05 UTC). Request: "check now". Read-only external verification;
this request did not authorize merges, branch synchronization or remote edits.

## Instructions and scope

Read AGENTS.md and the complete generate-status-report skill plus its templates
and JQL references. Applied its evidence/status distinction to this current-state
check, not a new publication. Inspected azure-compute routing: its bare-VM,
connectivity and EMM workflows do not apply to this existing application's healthy
systemd/Docker verification; no VM provisioning workflow used. No deployment,
systemd start/restart or credential handling performed.

## Actual commands and operations, with purpose

- `git status --short`: preserve existing modified report and four untracked
  publication/explanation journals. No previous task changes were discarded.
- `gh pr view 20 --repo LahsenAitOiahmane/LabSphere --json state,mergedAt,mergeCommit,headRefOid,url,statusCheckRollup`:
  verify the owner repair PR has merged, not just green pre-merge checks.
- `gh api repos/LahsenAitOiahmane/LabSphere/commits/main --jq .sha`:
  identify exact current accepted main.
- `gh run list --repo LahsenAitOiahmane/LabSphere --branch main --limit 5 --json databaseId,headSha,status,conclusion,workflowName,event,url`
  and `gh run view 38964704133 --repo LahsenAitOiahmane/LabSphere --json conclusion,headSha,jobs,url`:
  independently confirm exact-main push CI and all four job conclusions.
- Jira JQL `project = SCRUM AND (sprint = 16 OR key IN (SCRUM-74, SCRUM-79)) ORDER BY key`,
  summary/status fields: all12 scoped issues returned, isLast=true; current S0
  and two pending review stories. No transition/comment written.
- getConfluenceContent425986 full HTML: confirm published page remains current,
  version1, space229380. It still states PR20 open and S0 eight Done; its earlier
  dated snapshot is now stale relative to the live systems.
- getConfluencePublicLinkStatus425986: DISABLED, read-only operation.
- `rg -n 'current.json|DELIVERY_|images|compose|health' infra/delivery/delivery.py`
  and `Get-Content infra/delivery/labsphere-delivery.service`: inspect state and
  probe layout before narrowly scoped runtime reads.
- SSH172.208.106.244 as azureuser with existing Downloads PEM path, BatchMode,
  IdentitiesOnly, pinned StrictHostKeyChecking and10s connection timeout:
  `sudo -n systemctl is-active labsphere-delivery.timer`,
  `sudo -n systemctl show labsphere-delivery.service -p ActiveState -p SubState -p Result -p ExecMainStatus`,
  read only the non-secret current.json deployment record,
  `sudo -n docker ps --format "{{.Names}}|{{.Status}}"`, and the last12 delivery
  journal lines. No key/token/config-secret values read or printed.
- A Python script passed to remote `sudo -n python3 -` (stdin, no file writes)
  asserted eight container image IDs against current.json, revision labels against
  current main, running/healthy, zero restarts/no OOM and actual published port
  bindings all127.0.0.1. It performed only GETs: frontend /200, each of seven
  backend health/liveness/readiness200+UP and unauthenticated API401. Only concise
  validation results printed, no Docker environment/credential details.
- `gh api repos/LahsenAitOiahmane/LabSphere/compare/main...<branch>` for sultan,
  mohamed and anas, selecting status/ahead_by/behind_by: inspect synchronization
  without fetching/merging/resetting/pushing developer branches.
- Clock tool read for journal checkpoint. apply_patch created this new journal.

## Observed results

PR20: https://github.com/LahsenAitOiahmane/LabSphere/pull/20

MERGED at2026-10-16T20:46:50Z (**21:46:50 Casablanca**). Current main / merge commit:
`eeaf5c61f0daa2189e4340511e6186bddfe44271`.
The merge happened externally before this check; the assistant did not perform it.

Exact-main push CI38964704133 SUCCESS: Backend quality, Frontend quality,
Platform safety, Secret scan all SUCCESS. CodeQL38964704120 SKIPPED, not passed.

Delivery timer active. Last oneshot inactive/dead with Result=success and exit0,
which is expected for a completed timer-driven oneshot, not an application outage.
current.json sha matches exact main above; previous_sha is c653c81fb6e38bfd1a3bb56c4b2b57daa1ef1d3a.
Recent logs show WAITING_FOR_MAIN_CI followed by DELIVERY_HEALTHY for eeaf5c6,
then a later DELIVERY_UNCHANGED for the same SHA. No manual delivery was triggered.

All eight app containers match recorded immutable image IDs and accepted-main
revision, healthy, zero restarts/no OOM; all described HTTP probes pass.
Four dependency containers remain healthy with approximately20h uptime.
This is private development runtime proof, not real user OIDC, feature completion,
load testing, public TLS or a production availability guarantee.

Jira S0: **9/10 Done** (67,68,69,70,71,109,110,111,112),113 To Do.
SCRUM-68 is newly observed Done; transition actor/criteria were not audited in
this check, so do not claim the assistant verified its outstanding audit criteria.
SCRUM-74 and79 remain In Review. No Jira statuses changed by this task.

Branch comparison with current main:

| Branch | Ahead | Behind | Status |
| --- | --- | --- | --- |
| sultan | 0 | 4 | behind |
| mohamed | 0 | 4 | behind |
| anas | 1 | 4 | diverged |

Anas has independent work to preserve. Normal merges after inspecting local
work/conflicts are appropriate; never reset/force branches to make them identical.

## Changes, problems and costs

Only this local journal created. Existing report edits/untracked journals retained.
Confluence accessible, publication correct but pre-merge snapshot now outdated;
not silently rewritten under a check-only request. No new application fault seen.
No new cloud resources, plan/role/NSG changes or build triggered. Read-only HTTP,
SSH and API checks consume ordinary existing resources/allowances; actual cost
not measured. Azure resource billing unchanged; budget alerts remain no spend cap.

## User-reported versus proposed execution

No new user-reported commands; merge/runtime/Jira states independently observed.
Proposed follow-ups, NOT executed: update the existing Confluence/local readiness
snapshot with this checkpoint; review SCRUM-79 acceptance now that repair is
accepted and normal main-gated convergence is proved; keep74 until actual OIDC
proof; complete Terraform113; normally merge main into developer-owned branches
with their changes preserved. Do not infer authorization to perform these actions
from this status check alone.

## Rollback and cleanup

No external mutations to roll back, no temporary infrastructure/files created,
no application stopped or data removed. Keep this journal as audit evidence.
Any future rollback of accepted main/runtime must be a separately scoped action.

## Validation of task artifacts

New journal written using apply_patch; local whitespace validation follows.
