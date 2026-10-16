# Isolated native Jira PR-created automation smoke test

Date: 2026-10-16, Africa/Casablanca. User explicitly approved one test Jira task
outside S0 and a temporary documentation-only branch/PR to main, closed without
merging after verification. PR2 and teammates' branches must remain untouched.

## Baseline and task preparation

- Read AGENTS.md and inspected search-company-knowledge skill; no knowledge search
  was needed for this execution-only fixture task and that skill was not used.
- `git status --short`: existing metadata implementation and earlier dirty
  journals preserved, no staging or checkout/reset. This task's journal/fixture
  are local new files; publishing is restricted to the single fixture document.
- `gh api .../git/ref/heads/main`: baseline
  5e459f257985a88543af8b14ebc79b9b20ab8e4a.
- `gh pr view 2`: OPEN, head272eeb77b01bc9a257ae4483089b0ce77c386078,
  base main. No mutation performed.
- Accessible Atlassian resources: expected site confirmed. SCRUM-68 readback:
  In Progress. No completion transition will be made from fixture creation.
- Created SCRUM-114, ID10113, Task, Low priority, assigned Lahsen, labelled
  automation-test/disposable-fixture/scrum-68-verification. No parent, sprint,
  points, release or due date supplied. Initial returned status To Do. Creation
  time2026-10-16T00:35:14Z. Description clearly distinguishes manual setup from
  the expected automated In Review result and forbids merging the test.
- Read valid transitions for SCRUM-114 before manual In Progress preparation.

## Planned GitHub fixture and validation boundary

Create only codex/SCRUM-114-jira-review-smoke from the exact main baseline plus
docs/journal/2026-10-16-jira-review-smoke-fixture.md. Use Git data API with the
explicit main base tree and one content entry; no checkout, dirty index or
working-tree snapshot, so earlier user changes cannot leak into this test.
Inspect compare output to prove exactly one Markdown file, then create a normal
non-draft PR (not an automatic merge) with SCRUM-114 in the title. Do not mention
other issue keys in its title/message/body, to isolate native issue association.

Watch the test issue's status/history, not a manual In Review transition. Native
rule audit log may require the user's own Jira browser. Configuration and source
event creation alone are not successful execution. Exact resulting IDs, SHAs,
timestamps and cleanup will be appended after tool readback.

## Cost, recovery and current state

No Azure changes, paid service/trial or permissions expansion. Test issue is
outside S0 by creation scope; verify custom sprint field before acceptance.
Any triggered Actions/Jira runs may consume existing plan allowances; no new
subscription is purchased. Do not infer CI success from native status changes.
No merge, force push, branch policy change or issue deletion is authorized.
Close the test PR after collecting evidence and retain it/task as audit history;
do not delete the temporary branch without an explicit cleanup decision. If a
test fails, retain actual failure evidence and ask for the native audit log.

## Actual execution and result

1. Manually prepared test task only: transition21 To Do -> In Progress confirmed
   at2026-10-16T00:36:04.823Z; changelog10335 names Lahsen. This is setup, not
   successful test evidence. Immediately before opening PR, readback still
   In Progress and Sprint/story-point custom fields had no value.
2. GitHub Git data API preparation used PowerShell structured JSON piped to
   `gh api --input -`, not shell-built source or temporary credential files.
   Inspected `git/matching-refs/heads/codex/SCRUM-114-jira-review-smoke` first:
   no existing ref. Asserted main still equals the explicit baseline. Read its
   commit tree, POSTed a new tree with that base and exactly one fixture content
   entry, POSTed one commit with baseline as sole parent, and POSTed only the new
   test branch ref. No existing ref updated. Fixture commit:
   5e5f25d6bd8354214d5a05673e4c56ecd6356eeb.
3. `gh api .../compare/<base>...<fixture>`: ahead1, behind0, one commit, exactly
   one added Markdown file,13 additions/0deletions. No application/workflow files.
4. `gh pr create --base main --head codex/SCRUM-114-jira-review-smoke` with title
   `test(jira): SCRUM-114 verify native PR-created review transition`:
   https://github.com/LahsenAitOiahmane/LabSphere/pull/3 . Created non-draft at
   2026-10-16T00:36:46Z, autoMergeRequest null. Attached this created PR to the chat.
5. Subsequent Jira read: SCRUM-114 In Review, updated00:36:53.647Z. Complete
   changelog returned total2/isLast=true: manual setup10335 plus transition10336
   In Progress(10001) -> In Review(10002), author Automation for Jira,
   account557058:f58131cb-b67d-43c7-b30d-6b58d40bd077, accountType app. The agent
   made no In Review transition call. Positive native automated-transition
   evidence occurred7.647seconds after PR creation. Attribution uses actual
   chronology, before/after status, complete field history and our recorded
   calls, not the author's accountType alone. Exact rule/run ID still requires
   native audit entry; do not claim this API returned the rule audit log.
6. `gh pr close 3 --comment <test evidence>`: closed at00:37:23Z without merging.
   Readback CLOSED, mergedAt null, autoMergeRequest null, unchanged fixture SHA.
   `statusCheckRollup: []`: no CI checks ran on this old-main-based test fixture;
   this is not a green build/CI/security acceptance or a main-policy bypass test.
7. Readback after close: SCRUM-114 remains In Review, Sprint empty. PR2 remains
   OPEN/unmerged at its original272eeb7 head. Main remains exactly5e459f2. Current
   local git status still preserves all prior dirty/untracked changes. No local
   branch/index/checkout or existing remote branch update was performed.
8. Added Jira comment10049 to SCRUM-68 with positive evidence and outstanding
   native audit, negative-path and merged-completion acceptance. Added10050 to
   SCRUM-114 documenting setup versus automatic result, closure and retained
   fixture. These comments are manual evidence summaries, not event automation.
   SCRUM-68 readback remains In Progress in S0/sprint16; no scope/status inflation.

## Cleanup, limitations and next action

Test PR3 is closed, not deleted or merged. Test branch and its single commit are
retained for traceability/recovery; task114 is retained outside all sprints and
In Review pending audit confirmation. Do not confuse the disposable test task
with completed product work. It can be administratively resolved/archived later
with the outcome clearly documented; no issue deletion performed.

Remaining: user opens LabSphere - PR opened to In Review -> Audit log, expands
the execution for SCRUM-114 (about01:36:53 on2026-10-16 Africa/Casablanca), and
shares rule/run identity, status and step results. Official audit documentation
was consulted: https://support.atlassian.com/cloud-automation/docs/what-is-the-automation-audit-log/ .
The exact audit entry is not available through our exposed connector operations.
No further test issues/PRs or negative-path events were created beyond the single
approved fixture. Native merge-completion policy remains intentionally unsettled;
no automatic Done/merge/deploy was exercised. This positive test is successful
but does not by itself complete all SCRUM-68 acceptance.

No Azure cost change, paid subscription/trial or permissions change. No GitHub
Actions checks were observed for test PR3; Jira native processing may consume the
site's existing automation allowance. Actual billing/quota was not audited.
If needed, disable the rule from the user's browser before investigating bad
events; no automated transition reversal or production cleanup was required here.
