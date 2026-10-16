# Jira-GitHub integration and acceptance runbook (SCRUM-68)

## Verification update: isolated positive smoke test

2026-10-16: later than the preparation notes below, user screenshots confirmed
LabSphere-only repository selection and actual Jira development linkage. The user
enabled the reviewed PR-created rule. In the approved isolated test,
[PR3](https://github.com/LahsenAitOiahmane/LabSphere/pull/3) caused
[SCRUM-114](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-114) to move from
In Progress to In Review: changelog10336 at00:36:53.647UTC names Automation for
Jira,7.647seconds after PR creation. Manual preparation was only To Do to In
Progress. PR3 was closed without merging; main and PR2 are unchanged. The task
is outside all sprints. No CI checks ran for this old-main-based fixture.

Subsequent user screenshot shows a green recent execution of the exact named
rule, LabSphere - PR opened to In Review, on test task114. Together with the
field history, this confirms positive native rule attribution. An expanded audit
run ID/step export was not supplied; do not confuse that detail with a missing
positive result. Negative paths and original merged-completion acceptance
remain outstanding; SCRUM-68 has not been marked complete. Earlier unverified
status statements below describe the initial preparation, not this later result.
See [live smoke journal](../journal/2026-10-16-jira-review-automation-live-smoke.md)
for exact SHAs/times, isolation, cleanup and limitations. No further rule or
completion-policy change is implied by this update.

## Status and boundaries

Prepared 2026-10-16, Africa/Casablanca (inspection began 2026-10-15 UTC).
Repository: private `LahsenAitOiahmane/LabSphere`; Jira project: `SCRUM`;
site: `https://lahsenaitoihmane.atlassian.net`; S0: sprint16.

**The live connection and automation have not been verified or enabled by this
task.** Jira authentication is required in the browser setup screen. The connected
Atlassian tools can read/update issues but expose no supported automation-rule
or GitHub-installation management operation. An empty issue Development field
and empty repository webhook list do not prove that no GitHub App is installed.
GitHub installation-list diagnostics rejected the current CLI token type.

What is implemented in the repository: offline PR-title validation and fixtures,
an independent read-only `Jira linkage` check, and this operator runbook. It does
not send events to Jira, validate issue existence, transition issues, merge code,
change branch ownership, or deploy anything. It is not yet an additional required
branch-protection check; the existing four required CI contexts are unchanged.

## Developer contract

Keep the assigned branch: `sultan`, `mohamed`, `anas`, or owner's `lahsen`.
Do not create new feature branches to satisfy generic integration examples;
current branch rules deliberately restrict those names. Link activity using:

```text
PR title: feat(equipment): SCRUM-77 add equipment creation
Commit:  feat(equipment): SCRUM-77 validate equipment fields
PR body: Jira issue link, scope, test evidence, remaining acceptance/deployment
```

Use actual, existing issue keys, not `CAC-n` from the original import proposal.
Include only issues genuinely implemented by the PR. Several real keys in one
title are supported, but linking an issue does not mean its full acceptance is
complete. PR2 is a multi-story foundation and must not automatically close every
linked story when eventually merged. Each owner reviews the actual issue scope.

`build-config/verify_pr_metadata.py` checks title syntax using GitHub event JSON;
it never inserts PR titles/bodies/branches into shell scripts. It logs extracted
keys only. No Jira token, password, webhook secret or GitHub write permission is
needed. It cannot check keys against Jira offline. The verified Dependabot author
login, numeric ID49699333, Bot type, same-repository head, and `dependabot/` prefix
are all required for its no-key exception. This does not grant the bot new access.
Other automation PRs need real keys unless separately reviewed and implemented.

The separate PR workflow runs on opened, edited, synchronize, reopened and
ready_for_review, including title-only edits that do not trigger the main CI.
It uses ordinary `pull_request`, ephemeral GitHub-hosted runners, pinned actions,
`contents: read`, no stored checkout credentials and no secrets. PR code is
untrusted even in a private repository. Do not replace it with privileged
`pull_request_target` checkout/execution of PR code. Owner review protects this
repository-owned check; it is not an independent tamper-proof policy service.

## Operator setup: inspect first, then connect

1. Sign in to Jira yourself in the opened browser panel. Never paste credentials,
   cookies or tokens into chat, source files or Actions logs. Confirm the current
   account has the site's integration-management permission.
2. Open Apps / Manage apps; search for the official **GitHub for Atlassian** app.
   Inspect any existing connection before installing another integration. Record
   the publisher, installation ID, account, selected repositories, sync health,
   and permissions in the task journal; omit credentials and webhook URLs/secrets.
3. Check the supported installation/account chooser against this repository's
   actual ownership. It is currently owned by a personal GitHub user, not an
   organization. Atlassian's published setup describes organization-owner access.
   **Do not infer that the current personal account is supported, or transfer the
   repository to make the chooser work.** If it is unavailable, stop and ask the
   owner to choose a separately evaluated integration path or account migration.
   A GitHub ownership transfer would require reviewing private-repository plan,
   collaborator and branch-control implications first.
4. If a compatible account/connection is available, review requested permissions
   with the owner. Select **Only select repositories → LabSphere**, not all current
   and future personal repositories. No paid connector, plan upgrade or trial
   activation is authorized by this runbook. Follow the currently displayed native
   setup; capture evidence of a successful sync and any backfill delay.
5. Inspect existing Jira workflow triggers and automation flows to prevent duplicate
   transitions. Record/export existing rules before editing. Use project-only
   scope for SCRUM, least-privilege rule actor, and restrict rule editing to the
   appropriate project administrators. Do not silently alter global permissions.
6. Prove linking with a real agreed issue/PR event. A manually added Jira comment,
   remote issue link, GitHub check, or manual transition is not native event proof.

Official installation flow and linking requirements:
[Connect GitHub Cloud to Jira](https://support.atlassian.com/jira-cloud-administration/docs/integrate-with-github/).
Permission and sync considerations:
[GitHub integration FAQ](https://support.atlassian.com/jira-cloud-administration/docs/github-integration-faq/).

## Automation policy to review before activation

The original SCRUM-68 criterion says CAC-key PR opened/merged automatically moves
the issue to review/Done. Preserve that historical criterion until the owner agrees
the corrected SCRUM-key policy and completion safeguards below. These are rule
specifications, **not an importable JSON export or a claim of installed flows**.
Export actual configured rules from Jira after validation; do not invent internal
component IDs or an unsupported Automation API payload.

### A. PR created → In Review

Use the native Pull request created development trigger, project SCRUM only.
Constrain destination branch to `main`, destination repository to the exact
connected `LahsenAitOiahmane/LabSphere`, and current status to `In Progress` before
transitioning to `In Review`. Never reopen Done items or advance unrelated To Do
work merely because a key was mentioned. Check full repository identity/URL, not
just the name `LabSphere`; determine the actual emitted URL format in the audit
log before writing the comparison. Fail closed on missing/unexpected fields.

Available documented fields include `{{pullRequest.url}}`,
`{{pullRequest.destinationBranch}}` and nested repository information. Validate
them with the real connected event. An event's issue-key association, title edit,
draft/ready change, or reopening behavior must be tested rather than assumed.
The native documented trigger is PR **created**, not a guarantee of every GitHub
PR lifecycle event. If drafts cannot be distinguished safely, agree whether draft
creation should count as review; do not claim a ready-for-review-only rule exists.
Do not install a privileged custom bridge merely to fill an untested event gap.

Keep the action minimal and idempotent. Optional audit logging may contain issue
key, canonical PR URL and outcome, but not PR body, code, credentials or tokens.
CI success remains a separate gate; In Review means proposed for review, not that
all tests passed or that the owner accepted it. No flow grants merge privileges.

### B. PR merged → completion evidence; Done needs accepted criteria

**Do not enable a blanket merged → Done rule.** Owner-only GitHub merging is
necessary, but it does not establish that every issue's deployment, recovery or
other non-code acceptance criterion is complete. Labels, commit messages and PR
text editable by collaborators are not owner-only acceptance controls.

Proposed safe initial behavior: native Pull request merged trigger constrained to
this exact repository/main and SCRUM, then record merge evidence without changing
Done state. Lahsen verifies the issue and transitions it manually when complete.
For any future automatic Done path, first agree and implement an owner-controlled
Jira acceptance gate with tested permissions, verify all relevant PRs/acceptance
and deployment requirements, and prove merged-to-main event fields. If actor or
acceptance evidence cannot be reliably established, leave Done manual. Native
smart values must not be assumed to expose GitHub `merged_by` identity.

This completion-policy adjustment requires owner agreement; no automation or
acceptance-description rewrite is applied by this document. It is not permission
to merge PR2 for testing. Do not add Smart Commit transition commands (`#done`,
`#transition`, etc.) as a substitute for controlled acceptance.

### C. Other events and safety

Branch creation is not useful for long-lived fixed personal branches; do not
rename them or create extra branches just to trigger In Progress. Closing an
unmerged PR, a failed CI run, deployment failure, a merge into a personal branch,
or a Dependabot PR without a story must never mark a story Done. Do not automatically
reverse Done on delayed/duplicate events. Do not add rules that close sprints or
rewrite assignees, dates or sprint memberships. Existing SCRUM-68 assignee/S0 stay.

Trigger documentation and actual field contracts:
[Automation triggers](https://support.atlassian.com/cloud-automation/docs/jira-automation-triggers/),
[Development smart values](https://support.atlassian.com/cloud-automation/docs/jira-smart-values-development/).

## Validation and completion checklist

Use a clearly named test issue/fixture PR only after the owner agrees its scope;
never use or merge PR2 as the test fixture. Respect current owner-only branch
creation/update rules. Record issue keys, PR URL, head SHA, rule IDs, event times,
audit-log outcomes and actual status readback; redact secrets.

| Test | Required evidence |
| --- | --- |
| Local guard fixtures | Valid/multiple keys pass; old/missing/embedded keys and malformed events fail; safe bot exception; no title disclosure |
| Real PR check | Jira linkage green for PR2's actual title/head; no Jira credential required |
| Native linking | Real matching issue shows expected commit/PR in Development panel |
| PR-created rule | Eligible In Progress issue moves to In Review with native audit evidence |
| Wrong target/repository | No transition for another repository or non-main destination |
| Invalid key / no association | No unrelated issue transition; readable failure or no-match evidence |
| Draft/reopen/title edit | Document actual supported behavior; do not fabricate event coverage |
| Failed checks / declined PR | Never Done or accepted; owner merge controls unchanged |
| Merged completion | Owner-approved controlled test only, safe policy agreed first; real native merged-event evidence |
| Duplicates / multiple PRs | No backward transition or premature Done; all acceptance checks respected |
| Access regression | Developers still cannot push/merge main or each other's branches |

No live event tests above have yet been passed by this task. Local tests and a
GitHub metadata check are only a subset of SCRUM-68 acceptance. Keep it In Progress
until connection/rules/event evidence exist, and In Review until owner acceptance.
If the test merge is deferred, explicitly retain that unverified criterion.

## Cost, maintenance and rollback

This task provisions no Azure resources and activates no paid integration or
subscription. Metadata CI adds one short Linux job per matching PR event and uses
the repository's available Actions allowance; it is not a promise of zero billed
usage. Jira automation quotas and app entitlements must be checked in the actual
site before activation; do not assume a particular plan or free-run allowance.

Review app permissions, selected repository scope, sync health, rule failures,
automation quota and audit retention regularly. Stop failing/looping flows before
quota exhaustion. Keep safe rule exports and documented configuration, not secrets.

Rollback preparation: remove/revert the metadata workflow/helper/template changes
through a reviewed branch commit if unwanted. For future live setup, disable only
newly created project flows first; restore the captured prior configuration. A
connector can serve other projects: disconnect only the verified new LabSphere
scope with owner approval, not a shared app wholesale. Any statuses wrongly
changed need a separate documented correction from their known prior values.
