# Jira PR-review rule: full condition configuration confirmed

Date: 2026-10-16, Africa/Casablanca. Scope: review the user's expanded rule
screenshot and advise the next manual UI step. No external writes performed.

## Evidence and commands/tools

- Read AGENTS.md using Get-Content for mandatory task journaling.
- Screenshot shows flow name LabSphere - PR opened to In Review, native Pull
  request created trigger, and three AND-combined conditions: destination branch
  equals main; current status equals In Progress; PR URL starts with
  https://github.com/LahsenAitOiahmane/LabSphere/pull/ . The displayed URL wraps
  across lines and includes the required trailing slash. This resolves the
  prior truncated-value inspection gap; literal input whitespace is not probed.
- Action is Transition the work item to In Review. Toggle remains Disabled;
  Save is blue. No claim that latest edits were persisted or activation occurred.
- Consulted official enable/disable documentation for next manual UI guidance.
  https://support.atlassian.com/cloud-automation/docs/enable-and-disable-jira-automation-rules/

## Outcome and proposed user steps

Visible configuration matches the intended review-transition rule. Recommend
Save, enable the rule, and save/confirm if prompted. Activation is proposed user
execution, not performed or independently verified here. This does not grant
merge rights, merge PR2, add an automatic Done action, or prove runtime behavior.

After activation, validate through a separately agreed controlled PR-created
event and inspect the rule audit log plus issue status. Existing open PR2 is
not expected to be replayed merely by activation. Do not close/reopen/merge it as
a shortcut, and do not create new branches/test issues without agreed scope.
Native runtime fields, actor permissions, event association and outcomes still
need actual event evidence; configuration inspection is not an execution test.

## Changes, cost, rollback and next steps

Created only this local Markdown journal. No Jira issue/rule mutations, GitHub
push/PR/merge, branch-protection change, CI run, Azure resource, paid plan or trial.
Earlier local changes remain untouched/unpublished. No runtime rollback needed
for this inspection; if a future enabled rule behaves incorrectly, disable it
and inspect audit evidence before correcting any issue states. Activation may
consume the site's automation allowance when matching events execute; plan/quota
and actual billing are not independently verified. Next: user confirms enabled
state, then agree a safe runtime validation fixture without merging PR2.
