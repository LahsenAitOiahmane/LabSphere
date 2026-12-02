# Stock rollout, developer branch synchronization and RabbitMQ

Date 2026-11-10 (Africa/Casablanca).

## Accepted release and Azure evidence

The owner reported a PR update and requested deployment verification, branch sync,
cleanup and the maintenance-to-stock delivery work. `gh pr view` confirmed #15 was
a closed jsdom update. Stock was merged by the owner in #50 at 16:42:31 UTC.
`git fetch origin --prune` and `git diff --exit-code 4a9677a cd5ff95` verified the
accepted main SHA `cd5ff95b165b7c3c2478deafc3e062ba6193da0a` has the reviewed tree.
All four jobs on main CI 42857273719 passed.

- Checked the Azure service and installed controller before delivery. Used the
  existing stock credential in a private read-only `psql` preflight to verify login,
  schema privileges and the absence of Flyway history before deployment.
- Paused the timer during replacement. Staged only the reviewed controller bytes,
  verified the old and new Git blob IDs, and atomically installed the PR50 controller
  with mode 0700. Kept `delivery.py.before-pr50` and removed the staging copy.
  Resumed the timer and used the ordinary controller, which waited for main CI.
- `.tools/verify-pr50-live.py` verified the promoted SHA, matching IDs and labels for
  eight application images, eight successful scan markers, all 12 containers healthy,
  successful stock V1 and maintenance V2 under their respective service accounts,
  the dedicated stock secret mount, and private gateway-to-stock readiness HTTP 200.
- Public HTTPS and health passed. Stock rejects anonymous access with HTTP 401.
  No recent ERROR or startup failure lines appeared in stock, maintenance and gateway.
  A signed-in stock check was not performed. Internal ports remained private.
- Ran the existing backup service. Verified set `20261110T165816Z-d075b9e7` passed
  an isolated restore for cac, keycloak and postgres at 16:58:35 UTC. No live restore.

## Branches

Used `.tools/sync-pr50-branches.py` to compare live refs and trees, prepare normal
merge commits for Anas and Sultan, and fast-forward Mohamed. An atomic push moved
the three branches. All match main tree `d0f4d550f66f7a2143732eea6c7b925b7f97a6a4`.
Old tips and accepted main are ancestors of each new tip. All three push CI
runs listed below completed successfully.

| Branch | New tip | Push CI |
| --- | --- | --- |
| anas | 9d428bc66e701a66517bbad68b11d15fdfb7f5a3 | 42859995886 |
| sultan | fe0d551253922e57f775e20f48d26e13c7e2bdee | 42859995622 |
| mohamed | cd5ff95b165b7c3c2478deafc3e062ba6193da0a | 42859996220 |

Deleted remote `codex/scrum-76-service-integration` with a lease after confirming
PR49 merged and its tree was accepted. Preserved recovery refs under
`refs/backup/20261110-after-pr50/`. Retained active automation branches and the new
PR51 review branch. The previous local worktree and pending journals were preserved.

## RabbitMQ implementation and checks

Created an isolated topic branch from accepted main. PR51 adds confirmed outbox
publication, broker-only stock delivery, idempotent inbox and movement, durable
dead-letter handling and service-specific broker permissions. The Azure flow
requires an explicit operator enable marker and both broker secrets. The VM's
existing RabbitMQ is 4.3.6. The listener uses `basic.reject` for bounded retries
on that version. Zero pending part-use events existed when queried read-only.
Recheck the backlog before enabling and reconcile any manual deductions.

Local checks included the Java 21 maintenance and stock Maven reactor, delivery
unit tests, local bootstrap unit tests, actionlint and `git diff --check`. Initial
checks exposed an AMQP accessor mismatch, a shared test database ordering issue,
and a local secret-count assertion. Corrected each. Docker Desktop's Linux engine
was unavailable locally, so the real broker check runs on a disposable GitHub CI
project. The CI smoke starts both JARs and tests delivery, duplicate handling,
low-stock outbox recording and a dead-letter refusal. No RabbitMQ feature was
enabled on Azure. The Jira connector currently grants a different site than the
one holding SCRUM-91, so no Jira change was made.

The first broker CI run 42860667173 passed the full real-broker scenario and
93.15 percent changed Java line coverage. Its Maven and packaged runtime scans
flagged four High findings in the Spring Boot default `amqp-client` 5.30.0.
Downloaded the redacted scan artifacts, verified the vendor's 5.34.0 release,
and selected that patched version in the parent POM. Repackaged locally and
verified that both JARs contain exactly `amqp-client-5.34.0.jar`. CI rerun
42861976214 verifies the new PR head `e4c1d3c674ea74f03da7403da2d97f8edc10ee3a`.
All four jobs and Jira linkage passed on that head. The patched version passed
both dependency scans and the real-broker confirmation, duplicate, threshold
and dead-letter checks again. Marked PR51 ready for review with `gh pr ready 51`.
GitHub still reports branch protection blocked. Owner merge and controlled Azure
activation remain separate steps.
The attempted Docker Desktop startup did not expose a Linux engine, so the
stalled CLI client from this task was stopped.

## Cost, rollback and next work

No new Azure resource was created. Normal CI, existing VM and backup usage apply.
Keep the previous application manifest and controller backup for rollback.
Do not restore a live database to undo a deployment without a separate recovery
decision. Retain messages and database outbox/inbox rows on a RabbitMQ rollback.

Review PR51 and its broker check, then follow its runbook to enable delivery on
Azure. Notifications for low-stock records remain a separate integration.
Mohamed can start frontend work against the accepted maintenance, calibration and
stock API contracts on his synchronized branch. Other developers can continue the
remaining services in parallel. Keep each PR scoped and coordinate contract changes
with Mohamed before merging them.
