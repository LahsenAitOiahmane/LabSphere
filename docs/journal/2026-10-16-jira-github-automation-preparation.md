# SCRUM-68: Jira-GitHub automation preparation

Date: 2026-10-16, Africa/Casablanca. Clock inspection: 2026-10-15 23:32 UTC,
which is after midnight locally. Scope: approved next platform task; PR2 remains
unmerged, no Azure deployment, integration purchase or ownership transfer.

## Investigation: commands/tools and purpose

- Read AGENTS.md, existing workflow/PR template, build-config test conventions,
  README and developer-ready planning journal. `git status --short` and `git log
  -1` identify the existing dirty journals and branch baseline272eeb7; preserve
  those unrelated files without staging/overwriting them.
- `rg --files .github docs build-config` and `rg -n -i` for SCRUM-68/Jira/GitHub/
  automation: locate existing policy, historical CAC import and acceptance gaps.
- Used the search-company-knowledge skill: read it completely; cross-system Rovo
  search initially rejected limit5, corrected to10, then returned502. Fell back
  to authoritative known issue plus repository documentation; no claim that all
  Confluence knowledge was successfully searched.
- Accessible Atlassian resources: verified current site's read/write Jira access.
  Get SCRUM-68 full: To Do, S0/sprint16, parent58, assigned Lahsen; original
  description still says CAC-key opened/merged → review/Done. Development value
  `{}` is not definitive installation evidence. Discover queries for Jira flows
  and development data returned no supported management operations; do not invent
  API names or access the browser's internal APIs.
- `gh repo view --json nameWithOwner,isPrivate,viewerPermission`: private personal
  owner repository, ADMIN. `gh run list`: latest272eeb7 PR38821960095 and
  push38821952315 CI both success; CodeQL38821960087 skipped, not a pass.
- `gh api repos/LahsenAitOiahmane/LabSphere/installation`:401, endpoint needs
  GitHub App authentication. `gh api user/installations`:403 unsupported current
  token type. These are inconclusive, not evidence the app is absent.
- `gh api repos/LahsenAitOiahmane/LabSphere/hooks` filtered to IDs/name/active/events:
  empty list. GitHub Apps do not have to appear as ordinary repository webhooks.
  No webhook config/secrets read or printed.
- `gh api users/dependabot[bot]`: verified ID49699333/typeBot/login for narrow
  metadata exception. `gh pr view 2`: open, main←lahsen, title includes70/71.
- Read current official Atlassian installation, trigger and smart-value docs,
  cited in the runbook. Native documented setup describes organization ownership;
  current personal ownership needs chooser compatibility verification, not an
  unauthorized repository transfer. No universal support/unsupported claim made.
- Browser-only CUA inventory: no authenticated existing Jira tab. Opened
  SCRUM-68 visibly; it redirected to Atlassian login. Asked user to sign in in the
  browser (no password/token requested). No app installation/authorization clicked.
  Inspected computer-use skill, but did not use native Windows automation.

## Actual changes

- SCRUM-68 transition21: To Do → In Progress, returned confirmed status. Read
  available transitions first. Assignee, sprint, description and summary unchanged.
- Added token-free Python PR metadata validator and unit/CLI fixtures. Require
  standalone SCRUM-number syntax in PR title, allow multiple keys, reject old CAC
  placeholder-only titles, controls and malformed data. Never execute or echo raw
  event text. Verified Dependabot same-repository/prefix/identity exception only.
  Syntax is not online issue-existence or native event validation.
- Added separate read-only `Jira linkage` PR workflow for opened/edited/sync/
  reopened/ready events. No pull_request_target, secret, API write, privileged
  runner, additional required context, main merge or branch-policy change.
- Updated PR template/README and added detailed setup/acceptance runbook. Fixed
  personal branches are retained. Original Jira acceptance text is not silently
  changed: SCRUM correction and safe automatic-completion policy require review.
  Merged→Done blanket automation is not enabled.

## Validation and remaining work

`py -3 -B -m unittest discover -s build-config -p test_verify_pr_metadata.py`:
14 tests pass, including real CLI success/nonzero failures and output-redaction
fixtures. `gh api .../pulls/2` piped in-memory to the validator: actual PR title
passes with SCRUM-70/SCRUM-71, without event payload files or Jira mutation.
`git diff --check` passes (only existing Windows line-ending normalization warning).
Complete suite `py -3 -B -m unittest discover -s build-config -p 'test_*.py'`:
**62 tests passed in63.327s**, no skips reported. This includes the14 new metadata
tests; it is not a full Maven/frontend build or hosted workflow event test.
No local actionlint/PyYAML was available; no package was installed just to claim
workflow validation. GitHub workflow acceptance is not yet tested.

User explicitly chose setup in their own browser rather than logging into the
opened panel. No further browser interaction will be performed; deliver native
connection steps and the personal-account chooser stop condition. Jira progress
comment records preparation, passing local tests and remaining acceptance; this
manual comment10048 does not prove event automation. Changes remain local/uncommitted,
not in PR2 or main. No new CI run or required-check policy change has occurred.

Live integration/rules remain unverified pending
authenticated UI, supported account connection and event tests. Do not mark Done
from a manual connector comment or local check. In particular, PR2 must not be
merged as a validation shortcut.

## Cost, recovery and next steps

No cloud resources, paid service/trial, credentials, repository ownership or
permissions changed. The new short GitHub-hosted job consumes Actions allowance;
exact billing depends on plan/quota. Review actual Jira quota/app terms before
activation. Existing USD50 Azure alert budget is not a spending cap.

Rollback: reviewed revert of this task's repository changes; restore prior Jira
status only if work was abandoned. Existing unrelated dirty journals stay intact.
No live connector/flow needs rolling back because none was changed. Next: obtain
Jira UI login, inspect app/chooser and native rules, agree corrected completion
policy, then prove real linked events without merging PR2. Request owner direction
if personal-account support or permissions require a materially different path.
