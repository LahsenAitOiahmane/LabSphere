# Wire maintenance and calibration into Azure delivery

Date 2026-11-08 (Africa/Casablanca).

## Request and starting state

The owner asked to follow up on PR #48, check Sprint 1, verify Azure connections and
provide a note for the developer. GitHub main was `b6f6663`. The VM was healthy on
`315bad3` following the rollback described in the prior journal. Jira Sprint 1
(sprint ID 15) contained nine items. Eight were Done. SCRUM-76, the gateway story
assigned to Sultan, was In Progress.

## Executed

- Queried Jira Sprint 1 and SCRUM-76. Fetched main and opened an isolated worktree
  for the follow-up. Preserved prior workspace edits and journals.
- Updated the delivery manifest so each database-backed service gets its own JDBC URL,
  role and secret mount. Set the internal equipment upstream for maintenance and
  calibration, and the private service origins for the gateway. Added database health
  to maintenance and calibration readiness.
- Extended the existing authenticated bounded relay to the explicit maintenance and
  calibration API paths. Upstream origin selection is fixed by route. Shared security,
  request limits and headers such as If-Match and Idempotency-Key apply to all routes.
  Added coverage that checks the selected upstream and that anonymous and unlisted
  requests never reach it.
- Ran 31 delivery unit tests and checked the patch for whitespace errors.
- Ran Maven verification on Java 21 for the gateway, maintenance, calibration and
  platform security. Both domain modules passed against disposable PostgreSQL,
  including the updated readiness configuration.
- Through known-host-checked SSH, ran a read-only login and privilege check on the VM
  using each role's existing secret from within PostgreSQL. Both roles authenticate at
  `postgres:5432`, have usage and create permissions on their own schemas and lack
  access to the equipment schema. Neither schema had a Flyway history table at preflight.
  Secret values were not printed.
- Rendered the revised manifest locally, then piped it to the VM's
  `docker compose -p labsphere-app -f - config --quiet`. The VM accepted the config.
  This validates the manifest shape without starting containers.
- Copied the prior PR review, journal and README reference into this follow-up and
  added the developer handoff note and deployment procedure.
- Pushed the dedicated `codex/scrum-76-service-integration` branch and opened
  [PR #49](https://github.com/LahsenAitOiahmane/LabSphere/pull/49). GitHub applied
  the authenticated owner's existing branch creation bypass to this topic branch.
  No repository rule was edited.
- Added a gateway regression test for large Unicode calibration batches after the
  initial PR push. Only the measurement route has the larger bounded request limit.

## Deployment and recovery plan

After owner acceptance and main CI, install the reviewed controller using the existing
runbook. Pause the delivery timer only for the install window, wait for an active build
to finish, preserve the current release and verified backup, and resume the timer.
Validate the exact running revision, both Flyway histories, authenticated list requests
through HTTPS, anonymous 401 responses, and container health. The controller keeps the
prior Compose manifest for application rollback. Database restore is a separate operation.

No new Azure resources or pricing changes are required. Routine CI and VM usage applies.
