# Guidance: draft the first Jira review automation rule

Date: 2026-10-16, Africa/Casablanca. User supplied issue-level Automation panel
text reporting no recent runs and a project automation rule-library link.

## Inspection and commands

- Read AGENTS.md with Get-Content to follow mandatory task journaling.
- Inspected the pasted panel: no recent runs for this issue is not evidence that
  project/global rules do not exist. Do not create duplicates without inspecting
  the project's rules list.
- Read official Atlassian create-flow, conditions and development smart-value
  documentation via the web tool. Confirmed smart-value condition operators
  include Equals and Starts with, and native PR values include URL/destination.
  Sources:
  https://support.atlassian.com/cloud-automation/docs/create-and-edit-jira-automation-rules
  https://support.atlassian.com/cloud-automation/docs/jira-automation-conditions/
  https://support.atlassian.com/cloud-automation/docs/jira-smart-values-development/

## Proposed manual configuration, not executed

In LabSphere/SCRUM automation inspect existing rules first. If no equivalent rule
exists, create a project-scoped draft named LabSphere - PR opened to In Review:
native Pull request created trigger; Issue fields condition Status=In Progress;
smart-value comparison {{pullRequest.destinationBranch}} Equals main;
{{pullRequest.url}} Starts with
https://github.com/LahsenAitOiahmane/LabSphere/pull/ ; then Transition issue to
In Review. The PR URL prefix includes exact owner/repository and trailing slash,
not just a repository-name substring. Missing values should not satisfy these
conditions. Do not enable yet: inspect draft scope/actions and later verify
actual emitted values, actor permissions and native event outcomes.

Only associated issues are intended targets. In Review is review readiness, not
successful CI, owner acceptance or deployment completion. No branch creation,
teammate review requirement, main merge or automatic Done is part of this draft.
Do not expect a newly enabled created-event rule to retroactively replay PR2.

## Changes, validation, cost and next steps

Created only this Markdown journal locally. No Jira issue edits/comments/status
changes, rule creation/activation, GitHub mutation, CI event, Azure operation,
installation, paid service or trial. Draft instructions are not evidence of a
configured or tested rule. Existing local code/document changes stay intact.
No runtime rollback is needed; no new service cost incurred by this guidance.
Before activating a rule, inspect actual site quota and permissions. Next user
step: create/save draft only and provide its flow screenshot for review. If an
equivalent rule already exists, inspect it instead of creating another one.
