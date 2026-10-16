# Next step: private off-VM backup container

Date: 2026-10-15 (Africa/Casablanca).
Status: guidance only; no Azure resource/access changes or backup upload executed.

## Context and purpose

User asked what comes next. Local PostgreSQL backup setup and two isolated restore
drills passed in the preceding task. Backups remain on the same managed disk as
live database volumes. Budget USD 50 and actual alerts 50/80/100% were approved,
but creation is still unconfirmed. Do not treat either cloud copies or alerts as
active based on earlier setup instructions.

## Commands/checks performed

Read AGENTS.md, Azure Storage and Azure RBAC skill files and the existing PostgreSQL
backup runbook via Get-Content. Consulted Microsoft's container creation guidance.
Azure Storage guidance supports using a separate private container for backup
objects. RBAC was inspected for the later access step; no role recommendation or
assignment is implemented in this task. Existing documented validation is used;
no new SSH checks or live Azure inventory were performed.

## Proposed user action (not executed)

Azure Portal > stlabspheredev01 > Data storage > Containers > Add container:

- Name: backups.
- Anonymous access level: Private (no anonymous access).
- Preserve existing shared-key/anonymous restrictions and selected-network rules.
- Do not enable locked immutability/legal holds without a retention decision.
- Leave documents unchanged. If backups already exists, report it rather than
  deleting/recreating it or assuming it is empty.

This reuses the existing development account and creates no new VM/account.
An extra container separates organization/access scopes, but is not a security
boundary against the VM administrator or automatically independent recovery.
Do not upload credential-bearing dumps manually or share them in chat.

## Changes, cost, problems and validation

Only this Markdown journal was created. No runtime config, RBAC, account settings,
cloud lifecycle, timer, billing alert or backup data changed. No command to
delete data was proposed or run. No new cost from guidance; later off-VM copies
incur storage/transaction/retained-version charges. No exact price quoted.
Authenticated Azure management access remains unavailable to the assistant;
creation and private access status must be confirmed by the user or independently
validated later. No rollback required for the guidance itself.

## Following steps

After confirmation, settle the scoped backup identity/permissions without
subscription-wide grants, implement upload with hash-checked download, restore
from that downloaded copy, and journal actual results. The VM system identity
is shared: document-service access must not be assumed isolated from backups.
Then add backup-failure/staleness alerts and address broader recovery-secret,
configuration and document recovery. Complete/confirm the approved Azure budget
if it has not been created yet. No budget or off-VM backup is claimed complete.

Reference: https://learn.microsoft.com/en-us/azure/storage/blobs/blob-containers-portal
