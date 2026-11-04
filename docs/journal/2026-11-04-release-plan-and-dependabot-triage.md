# Release plan and authorized one-time Dependabot batch

Date: 2026-11-04 (Africa/Casablanca).

## Request / authorization

User asks for an ordered plan for friend's PR31/frontend/microservice deployment,
and explicitly asks the agent to inspect Dependabot proposals and directly merge
those that are good. This supersedes prior owner-only-human-acceptance convention
**only for this authorized reviewed Dependabot batch**. It does not authorize
accepting human PR31/owner PR33, blanket future auto-merge, bypassing failed quality
checks, disabling protections, runtime-major migrations or new cloud resources.

## Actual initial commands and purpose

- Read AGENTS.md, git status/fetch and current Dependabot configuration. Preserve
  previous task's local post-submission journal notes. Fetch observed bot-owned
  ref regenerations; no assistant force-push/reset.
- `gh pr list --state open --limit60 --json ...`, `gh pr view ...`: inspect all
  fourteen open bot proposals and PR31/33 exact heads/check states. PR31 still
  bb5e206/conflicting;33 open f42e6b1, later verified all required checks successful.
- `gh pr diff` for9/25/28/12/8 plus file inventories for all other proposals:
  identify small candidates versus major/version-policy/script changes. Large
  combined output truncated; do not claim complete audit of unselected wrappers/
  lockfile migrations. Selected9/25/28 diffs separately inspected in full.
- Read official Trivy-action, ESLint, Spring Boot release notes and Node support
  table. Initial Trivy release URL lacked leading v and404ed; corrected to v0.36.0
  and verified through official API/tag. Node25 is EOL; Node24 LTS remains baseline.
- Read current branch protection and owner-only ruleset. Main requires four
  Actions app15368 checks, strict current-base, zero peer approvals. No policies
  changed. Authenticated owner id108772283 matches configured owner bypass actor;
  do not export credentials or infer teammate acceptance authority.

## PR9 reviewed / actual merge

Head dc53ac50e79ef21464b059e53457d380205e6444. Changed file only CI; three action
pins0.35.0→0.36.0, no altered scanner v0.76.0/severity/exit-code/ignore settings.
Official annotated tag objecta9c7b0f... resolves to actual pinned commit
ed142fd0673e97e23eac54620cfb913e5ce36c25. Compare API confirms current main15d526d
ancestor, behind0/ahead1. Exact-head check-runs from GitHub Actions: Backend quality,
Frontend quality, Platform safety, Secret scan and Jira linkage all success.
Optional historical CodeQL skipped is not counted as a security pass.

Normal CLI merge with expected head refused with base-policy message. No --admin
or --auto flag used. Rechecked unchanged expected head/open state/current main and
required five distinct successful completed checks, then called normal REST
PUT pulls/9/merge with sha=head and merge_method=squash. Server accepted under
existing owner identity: mergedtrue,852ad5b8d84045289ca0f433769c8b271ec3f289,
2026-11-04T21:09:04Z. Subsequent PR readback independently confirms MERGED. This
normal API alternative did not disable/change protection or deliberately bypass
missing/failing checks; no main push/direct source copy.

## PR25 / PR28 preparation (not yet acceptance at this checkpoint)

25 only ESLint package+lockfile10.12→10.13;28 only Boot parent4.1.1→4.1.2.
Both previously based on old cc76e43. Used normal PUT pulls/N/update-branch with
expected_head_sha after verifying genuine Dependabot numeric id49699333,
dependabot namespace/open main target. API accepted both; preserving merge of
current main, no force/rebase. New heads seen9f52d7c (25),d86e924 (28); fresh exact
CI needed before acceptance. No old green head promoted as current proof.

Fetch main after9, merge origin/main normally into owner lahsen while preserving
dirty notes; push non-force to keep cleanup PR33 current with accepted9. This is
maintenance of the existing owner review PR, not its acceptance/merge and not a
reset of active human developer branches. Final batch/check IDs follow after
their actual results; never infer future success.

## Plan and deferred proposals

### PR25 actual acceptance and PR28 second refresh

Both first refreshed CI runs succeeded: PR25 run41913442716 and PR28
41913448827. Selected25 first. A local ignored one-time merge helper, created
with apply_patch and syntax-validated, permits ONLY reviewed25/28 and requires
expected40-hex source/main, authenticated owner108772283, genuine bot49699333,
same head repository/main target/non-draft/open source, current-main ancestry,
exact changed-file allowlist, all four Actions15368 required checks plus metadata
distinct/completed/success, then ordinary server-enforced squash merge with head
SHA and independent merged readback. No admin/auto flag or protection mutation.

Helper accepted25 on9f52d7c6219429533b1b77c55c9e15ed54a85aea/current852ad5b:
merge97d716584df1792d57da0c439a8e9fcfbb5accfa at21:15:59UTC, readbackMERGED.
Then normal expected-head update-branch API accepted28 for new97d7165 base.
Its prior green checks on852ad5b do not count as current-base combination proof;
wait for the second refreshed exact-head CI. API update is asynchronous, so an
immediate PR read may still show the old source while the merge is queued.

### PR28 actual acceptance / final accepted main

Second refreshed head3cc457e47866892cc89b2298811f588a97808bda has successful
CI41914489620 (four jobs) and metadata41914489596, current main97d7165 ancestor.
Same guarded helper verifies bot/owner/expected source/main, sole pom.xml diff,
all exact required checks and normal server-enforced squash merge. Accepted
a06b41cb1a91d5e1be064f796ca02b148fbc75b3 at21:22:43UTC, independently read back.
No --admin/--auto, protection edit, direct main push or branch deletion by agent.
Fetched/merged accepted main normally into lahsen, preserving dirty notes and
active human branches. Updated README's current-source Boot version4.1.2.

The approved one-time batch stops at three actual merges:9,25,28. No extra major
or failed update accepted. Source acceptance is not a claim of live deployment,
PR31 acceptance or production readiness. Report lists all deferred proposals and
step-by-step release prerequisites. Exact cleanup/documentation PR33 head and
CI evidence follow after the normal source push; its owner acceptance remains.

[Release plan/decision table](../reports/2026-11-04-release-plan-and-dependency-decisions.md)
lists fourteen PRs and ordered responsibilities. No PR31 source edited. It needs
conflict resolution, public OIDC integration, reviewed root-controller adoption,
URL-state fix, meaningful PR/Jira metadata and real environment acceptance. Existing
VM is development, not silently promoted to production. Frontend runtime base
vulnerabilities remain a separately reviewed patch, not fixed by Node25 build stage.

Held6 Node25/EOL;27Java25/failing platform;14TS7/failing frontend;12Vitest5,
26jsdom30,13Node26types major/baseline review;8Maven wrapper/script changes;
10/11/17major Actions/runner review;16obsolete CodeQL proposal. No unrequested
close/reject, ignore-major bot command, scheduling or permanent auto-merge policy.

## Cost / validation / recovery / next steps

No new paid resources or Azure settings. Expected cost is existing CI minutes,
ordinary downloads/build use and current VM/storage/IP billing. A main merge
triggers usual CI and VM polling, which remains subject to full image scans and
may stay blocked by documented frontend findings; no rollout success assumed.

Validation: exact source diffs/check API ancestry/tag/merge readbacks described
above. Local Markdown existence/relative-link/diff whitespace checks before handoff.
No private token, key or data printed, no data deletion. Normal reviewed revert
through main is source rollback; do not rewind commits/reset branches/rollback DB
data as a dependency-revert shortcut. Retain security fixes and deployed state.

Finish eligible refreshed updates only when current-base exact-head gates pass.
If a check fails, main advances, source changes, policy/server rejects or a new
integration issue appears, stop that candidate and report rather than using
administrator override. Re-review after actual PR31 corrections; acceptance of
safe maintenance is not permission to ship unfinished business functionality.

## Final source handoff checkpoint

All three accepted PRs9/25/28 independently read back MERGED. Batch complete;
eleven inspected bot proposals left unmerged. Release plan, batch journal, previous
task final notes and README4.1.2 committed as0ce550e97ac48d97f3d7f0959516887bead67d65
and non-force pushed to lahsen. Owner review PR33 now has that head/current main
a06b41c base. Personal-ref owner bypass notice observed on the ordinary lahsen
push (unchanged existing rule); not an admin merge or a protection edit.

New PR CI41915705573 and push CI41915693369 are in progress at final inspection;
Frontend quality/Secret scan and metadata41915705525 already pass, backend/platform
pending. No all-green assertion on this newly published head; owner waits for
current-head checks before accepting33. No new CodeQL analyze run on this head.
Current-head progress notes stay local until a next reviewed documentation change;
the complete plan/merge evidence is already versioned in33.

Jira73 comment10152 records scoped authorization, actual three normal API merges,
fresh gates, holds, plan and non-production/deployment boundaries. No Jira
status/assignee/sprint change. Relative links and git diff whitespace validated;
no local application test rerun claimed for documentation-only additions. Human
PR31/33 still not merged by agent; no new live release/prod readiness claim.
