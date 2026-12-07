# Synchronize developer branches and remove obsolete Codex fixtures

Date: 2026-11-06, Africa/Casablanca.

## Authorization and initial state

User explicitly requested syncing sultan/mohamed/anas with main, deleting useless
Codex branches, and a concrete technical/code-work plan. Preserve unmerged work,
owner-only main approval, existing branch permissions, unrelated dependency PRs
and the workspace's prior dirty/untracked journals. No force reset of developers.

Read AGENTS.md and status; fetched origin with prune. Accepted main is
905e6167745fa635dfbc9fa193c4506205fcd4a6 (PR46). No application source edit or
main push is required to synchronize these refs.

| Branch | Before SHA | Audit |
| --- | --- | --- |
| sultan | 902f0da11a483a390a79db74769250316e30c5b7 | 3 main-only/5 branch-only commits; squash history; two add/add frontend conflicts |
| mohamed | cc76e438b37ce2076899ba3b142b8fe2db8dfc64 | 12 commits behind, no branch-only commits; safe fast-forward |
| anas | 46c46c78f9404df8ee6ea2a9ce728a9da6d137b3 | 12 main-only/5 historical branch-only commits; clean merge yields main's exact tree |

Commands actually read: git branch -vv, for-each-ref, merge-base, rev-list,
merge-tree --write-tree, tree IDs, log/stat and GitHub closed PR metadata/files.
Sultan902f0da's entire tree equals accepted main d60c7bb/PR31:
e59659a500a18784b83643a5d98718d8826fe28e. Its branch-only history is already accepted
feature/platform work, not additional unpublished files. Therefore the two merge
conflicts in EquipmentWorkspace.tsx/test.tsx can use the owner-accepted newer main
versions. Require the resulting entire tree to equal current main before push.
Anas's earlier accepted history is preserved through a normal merge as well.

## Obsolete branch evidence

All three remote Codex refs are disposable SCRUM-114 Jira automation fixtures:

| Branch | Before SHA | Closed PR |
| --- | --- | --- |
| codex/SCRUM-114-jira-review-smoke | 5e5f25d6bd8354214d5a05673e4c56ecd6356eeb | 3, main target,13-line fixture Markdown |
| codex/SCRUM-114-negative-status | 43057c1590f57b04a26eefbaa4511d9b3802fd28 | 4, main target,9-line fixture Markdown |
| codex/SCRUM-114-negative-target | fe64124d656a2ad624bd4c80e242052e9f6d6fbc | 5, lahsen target,9-line fixture Markdown |

These PRs were intentionally closed without merging. The last branch inherits
older lahsen foundation history, so comparing its entire history to squash-merged
main exaggerates unique work. Verified its actual tip change and frozen PR file
list: only the documented disposable Markdown fixture. Foundation/security source
is accepted in later main. Their fixture documents explicitly identify the test
purpose; the user, not those documents, authorizes branch deletion now.

No open Codex PR found; remaining open PRs are dependency updates, left untouched.
No local codex/* branches exist (only main/lahsen). Preserve closed PR/Jira history.

## Planned mutations and validation

Create local recovery refs for every prior tip before remote updates/deletions.
Use detached worktrees under verified workspace .tools paths; merge main normally
into sultan/anas, resolve only the two proven accepted Sultan conflicts, assert
both final trees exactly match main. Fast-forward mohamed. Push all three updates
atomically with normal ancestry checks and recheck remote tips/main to detect
concurrent work. Never reset or overwrite unrelated developer commits.

Delete only the three audited Codex refs, atomically with explicit expected-tip
leases so a newly changed ref makes deletion fail. Preserve local recovery refs
and exact hashes, then verify remote files/main ancestry and absence of Codex refs.
Remove only clean task-created worktrees after resolving their absolute paths
inside this workspace. Record actual result below, not inferred from this plan.

## Technical/code assessment scope

Read current gateway, equipment persistence/migration/controllers and the other
five domain service file inventories; checked current assigned Jira stories.
Equipment CRUD/search/RBAC and its audit/outbox writes exist. Gateway currently
has a bounded equipment relay. Maintenance/calibration/stock/document/notification
still contain foundation/bootstrap/package structure, not completed business APIs.
No Terraform files found under infra. Exact next-code recommendations are recorded
separately; a healthy container alone does not prove those business features.

## Costs, recovery and next steps

No Azure resource, credential, permission or application runtime change intended.
Branch pushes trigger ordinary GitHub CI runner usage; no new paid service.
Recover a deleted ref from its local refs/backup/20261106-branch-sync/... reference
with an owner-reviewed push to its original name. Developer rollback must account
for subsequent work; never reset a branch blindly after new pushes. No DB/volume
cleanup, secret output or messages to team members. Document final refs, CI and
Jira evidence before completion.

## Actual completed branch changes

Executed bounded `.tools/sync_developer_branches.py` using Git subprocess argv,
explicit expected remote tips and a fixed accepted main. Before mutation it
created local refs/backup/20261106-branch-sync/<original-name> for all six tips.
Prepared merge tips also have local recovery refs. These are local recovery refs,
not new GitHub branches. No credential or private file content was recorded.

Detached worktrees .tools/sync-sultan-20261106 and sync-anas-20261106 were created
only after resolving paths inside this workspace and refusing existing paths.
Ran normal merge --no-commit --no-ff of main. Sultan's only conflicts were the
two expected frontend files; git restore --source905e6167 --staged --worktree
resolved those to the already owner-accepted versions, justified by the full-tree
equivalence to accepted PR31 recorded above. Both git write-tree results equaled
main's tree6360a48702aa82b126a3c8f41623bc1afb073ed2 before/after commits.

Created history-preserving commits:

| Remote branch | Final SHA | Result |
| --- | --- | --- |
| sultan | c7558957c68011027b65600a45e5e018014fb381 | Main merged, old Sultan history retained, exact main file tree |
| mohamed | 905e6167745fa635dfbc9fa193c4506205fcd4a6 | Fast-forward, same commit as main |
| anas | d4df4e69d7ad66f854bdc1a235d4bd607bc2ed5a | Main merged, old Anas history retained, exact main file tree |

Rechecked live main/all six prior tips immediately before mutation, then one
`git push --atomic origin <new-sha>:refs/heads/<developer> ...` updated all three
normally. No developer force push, history drop or main update. GitHub branch
rules/owner bypass permissions were not changed. New remote checks matched the
expected result, then all three obsolete Codex refs were deleted in one atomic
push with explicit --force-with-lease=refs/heads/<fixture>:<old-sha> guards. These
lease options protect branch deletion against concurrent changes; they were not
used to reset developer branches. Closed PR history and recovery refs remain.

Fetched/pruned remote tracking refs; git merge-base --is-ancestor verified both
accepted main and each old developer tip are ancestors of its new tip. Final
tree equality holds for all three. Remote ls-remote independently confirms main
unchanged, exact final developer hashes and no remaining codex/* refs. Removed
only the two clean task worktrees after absolute-path containment checks. Existing
review worktrees and pre-existing dirty/untracked journals were retained.

## Validation, Jira and technical plan checkpoint

No application source changed; exact file-tree equality to accepted main is the
primary sync verification. Main CI42100501699 already passed on905e6167.
The automatic new branch CI runs are42290909044 (sultan),42290908684 (mohamed)
and42290909452 (anas); their actual completion status is recorded separately after
it is known, not assumed from branch equality. No new implementation-mirroring
tests or main deployment were introduced just for ref synchronization.

Retried known-host BatchMode SSH to172.208.106.244 with8s timeout: still timed out.
No remote command ran. Current Azure power state/IP/NSG and live deployment were
not independently retrieved; do not claim the VM is stopped or the current merge
is deployed solely from source CI. November6 planning journal records the earlier
HTTPS timeout too. No firewall or power-state mutation was made.

Created docs/reports/2026-11-06-technical-next-steps.md with current source boundaries,
per-service runtime wiring, gateway/audit/history, business slices, reliable outbox
delivery, frontend/E2E, Terraform and production identity gate. It distinguishes
existing equipment audit/outbox writes from the missing readers/publisher and
healthy service bootstraps from implemented business APIs. Jira assignments were
read from existing stories, not changed to match an invented plan. Public primary
references support planned PostgreSQL/RabbitMQ/Blob access review; no provider,
runtime, migration or dependency implementation was changed here.

Recovery example for an obsolete deleted fixture, only if the owner needs it:

```bash
git push origin refs/backup/20261106-branch-sync/codex/SCRUM-114-jira-review-smoke:refs/heads/codex/SCRUM-114-jira-review-smoke
```

Restoration should first check that the name has not been reused. Preserve later
developer work before any rollback; no blanket reset or force-push prescription.
The normal remaining action is for developers to fetch/pull their synchronized
own branches, then implement the assigned next slices through reviewed PRs.

## Important fresh-CI finding and scope boundary

All three new branch CI runs completed: Backend quality, Platform safety and
Secret scan pass, Frontend quality fails only at the complete runtime image's
High/Critical vulnerability gate. Downloaded report identifies musl-utils1.2.6-r2,
CVE-2026-107891 HIGH, fixed1.2.6-r3. This is the same accepted file baseline on
all branches; no merge-content regression was introduced. November5's green main
run is not substituted for today's actual failed scan.

Prepared a minimal signed-runtime-package patch separately on owner lahsen, tracked
by new SCRUM-127/S1 In Progress, with its own journal and required source PR/CI.
Developer branches remain exactly equal to currently accepted main905e6167; do not
silently push unaccepted patch source there. After owner merges the fix, perform
another normal main synchronization so they receive the reviewed patch.

SCRUM-67 comment10166 records completed sync/deletion/recovery; SCRUM-114 comment
10167 records obsolete test-branch cleanup without claiming new automation tests
or changing its historical test status. Neither comment is a message to teammates.
Local journal/report files and previous final checkpoint notes are included in
the reviewed security-fix documentation change; no detached-worktree leftovers.

Final handoff: security PR47 on cfbadb94 passes all four required PR/push checks;
its image artifact shows both musl packages1.2.6-r3 and no High/Critical findings.
This does not retrospectively turn the three old baseline CI failures green or
change accepted main. Remote main/developer tips and no codex/* refs were checked
again before completion. Files, ancestry and local recovery refs remain verified.
Branch workflow is synchronized and cleanup complete; owner review of PR47 is the
next technical prerequisite before integrating that new main on developers.
