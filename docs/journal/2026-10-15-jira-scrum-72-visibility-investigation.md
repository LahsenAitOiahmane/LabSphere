# SCRUM-72 visibility investigation

Date: 2026-10-15, Africa/Casablanca. Initial status: read-only checks completed;
cause unresolved. See the dated recovery follow-up below for the later decision.

## Reason and scope

While updating S0 after the backend migration, the previously visible
infrastructure story SCRUM-72 disappeared from the current issue inventory.
The user answered that they had not removed/replaced it. Diagnose before making
a replacement; a404 alone cannot distinguish deletion, archival, or restricted
visibility. Do not claim the infrastructure acceptance disappeared or was Done.

## Checks executed and results

- Read the Jira internal-knowledge search skill; search connected content and
  compare live records with the earlier retained inventory, not remembered keys.
- Earlier complete issue inventory records SCRUM-72 as internal ID10071, summary
  "Provisionner OCI avec Terraform (VCN, 2 VM Ampere ARM, bucket S3)", In Progress.
  Earlier sprint audit assigned it to S0 ID16; manual Azure work was not Terraform
  acceptance. The OCI target is historical after the approved Azure decision.
- getJiraIssue(SCRUM-72):404 Issue not found.
- getJiraIssue(10071), the observed original ID:404 Issue not found. A simple
  key rename/move could not be resolved by ID with current access.
- Complete project JQL `project = SCRUM ORDER BY key ASC`, maxResults100,
  isLast=true: SCRUM-72/10071 absent; surrounding foundation stories and existing
  Done operator tasks remain accessible. No equivalent IaC story found in titles.
- Rovo cross-system search for SCRUM-72/Terraform/LabSphere returned SCRUM-109,
  the manually provisioned VM task, not the original/replacement IaC story.
  Search warned that some sources could not be queried; do not infer global
  nonexistence from incomplete search. Initial limit8 was rejected (minimum10),
  corrected to10; no write occurred.
- Operation discovery for Jira audit/deletion returned issue changelog/comment
  operations but no site audit/deleted-item read operation. No unsupported API,
  hidden credential, permission expansion or guessed write was used.
- Browser fallback: available browser inventory contained no authenticated Jira
  tab. Opened the single known issue URL in a temporary hidden in-app tab; it
  redirected to Atlassian's login screen. No identifier/credential submitted,
  no authentication/access control bypass attempted. Closed the diagnostic tab.
- Added an evidence/blocker comment to the existing S0 epic SCRUM-58, receipt10021,
  preserving visibility of the outstanding IaC scope without a speculative duplicate.

## Changes, cost, rollback and next steps

No Jira issue created, deleted, restored, moved or relabeled during this
investigation. No changes to subscriptions, cloud resources or access rules.
Rovo Search can consume connected-service credits; no credit purchase performed.
No rollback necessary; prior snapshots retained in task journals/Git.

A Jira administrator should inspect issue security/archived items/deletion audit
for SCRUM-72 (ID10071) and restore visibility or confirm deletion. Only then decide
whether to restore the original or create a clearly linked Azure IaC replacement.
Do not duplicate SCRUM-109: it proves manual VM setup, not reproducible Terraform.
The missing story is an open S0 scope/audit gap, not a completed requirement.

Sources: [S0 epic](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-58),
[manual Azure VM task](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-109),
and the earlier sprint-order journal. The original issue URL currently fails
through the connected account; its last known key is recorded above for audit.

## Later follow-up, 2026-10-15: user-approved scope recovery

The user subsequently confirmed there is no SCRUM-72 in their Jira view and
explicitly approved the presented Azure IaC replacement scope. Created new
[SCRUM-113](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-113), Task, To Do,
under SCRUM-58 in S0 sprint16; verified parent/status/sprint after creation.
This is new backlog scope recovery, not a restoration of the old issue/history.
The cause of disappearance remains unknown. No Azure or Terraform operation ran.
See [the recovery journal](2026-10-15-azure-iac-backlog-recovery.md) for commands,
Jira receipts, acceptance criteria, final CI verification and remaining work.
