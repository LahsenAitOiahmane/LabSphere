# Enable PR #51 RabbitMQ delivery on Azure dev

## User-reported work

- Lahsen reported merging PR #51. GitHub confirmed the merge at 17:33:39 UTC on 2026-11-10. The merged revision is `a0b68d58072b44fea8501a1174f13e09a3c28dc3`.
- Mohamed is working on the frontend redesign. Reviewed his brief as project context. It lists component libraries, motion libraries, and examples of UI patterns. The redesign remains separate from this rollout.

## Commands and changes executed

| Command or action | Purpose and result |
| --- | --- |
| `gh pr view 51`, then `gh api repos/LahsenAitOiahmane/LabSphere/pulls/51` | The first request returned an unexpected EOF. The REST fallback confirmed the merge, reviewed head, and merged revision. |
| `git fetch origin main`, `git rev-parse origin/main`, and `git diff --exit-code e4c1d3c a0b68d5` | Confirmed the exact main revision and that its tree matched the reviewed PR head. |
| `gh run view 42866212978 --json status,conclusion,headSha,jobs` | All four jobs passed for the exact main revision: Backend quality, Frontend quality, Platform safety, and Secret scan. Platform safety exercised the maintenance publisher and stock consumer with disposable PostgreSQL and RabbitMQ, including confirmation, deduplication, low-stock recording, and dead-lettering. |
| SSH preflight, `systemctl stop labsphere-delivery.timer`, and a read-only PostgreSQL outbox count | Confirmed no rollout was active, the feature marker was absent, and zero `PieceUsed.v1` events were waiting. Paused the timer so the first promotion would use the new controller and broker configuration together. The previous running revision was `cd5ff95b165b7c3c2478deafc3e062ba6193da0a`. The existing restore-tested backup set was `20261110T165816Z-d075b9e7`. |
| `git show`, Python syntax compilation, `scp`, and `git hash-object` | Extracted the accepted controller and broker provisioner, staged them on the VM, and verified their bytes against the accepted commit before installation. |
| `sudo python3 -B <staged provisioner> --azure` | Provisioned the maintenance publisher and stock consumer accounts, exchanges, durable quorum queues, bindings, and redelivery policy in the existing `labsphere` virtual host. The helper created the private enable marker only after broker setup succeeded. It returned `PIECE_USED_BROKER_READY`. |
| `cp -p`, `mv -T`, and `systemctl start` | Retained the prior controller as `/opt/labsphere-delivery/delivery.py.before-pr51`, installed the accepted controller atomically, restarted the timer, queued the delivery service, and removed the staged server copies. |

The application containers use private AMQP on `rabbitmq:5672`. Maintenance may publish only to `labsphere.maintenance.events`. Stock may consume only from `labsphere.stock.piece-used.v1`. Each app gets its own mounted credential. This rollout reused the Azure VM, storage, and RabbitMQ already in place. It added no Azure resource or SKU and incurred the ordinary VM build and runtime usage.

## Build failure and recovery

- `systemctl show`, filtered `journalctl`, and the Maven failure summary in the protected build log confirmed that the Azure candidate failed before image promotion. `InterventionApiTest.fullWorkflowRecordsHistoryPartsAuditAndEvents` expected one `PieceUsed.v1` event and counted two.
- The publisher test ran first and left its own row for intervention ID 1 in the shared embedded PostgreSQL database. The maintenance API test then counted that row with its real event for the same intervention ID. This was isolated to the build-time test database.
- Created an isolated worktree from merged `main` and fixed the publisher test to delete its own event UUID after each run. Ran `mvnw.cmd -B -ntp -pl backend/maintenance-service spotless:apply` and `git diff --check`, then committed `323c4d4`, pushed `codex/scrum-91-isolate-publisher-test`, and opened [PR #53](https://github.com/LahsenAitOiahmane/LabSphere/pull/53). GitHub logged an owner bypass for branch creation. The application source and database migrations are identical to PR #51.
- The workstation Docker engine was unavailable and Ubuntu WSL could not mount its disk. Created a Git archive of the fix, transferred it over SSH, and ran an isolated Docker build stage on the VM using Maven with `-Dtest=PieceUsedPublisherTest,InterventionApiTest -Dsurefire.runOrder=reversealphabetical`. All eight tests passed in the previously failing order. The test used disposable PostgreSQL. Removed the transferred archive and temporary test directory afterward. The retained worktree contains the fix branch.
- `gh pr checks 53 --watch` verified that all five PR checks passed. This includes Backend quality, Frontend quality, Platform safety with real broker delivery, Secret scan, and Jira linkage. [Fix CI run](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/42868444146).

## Live validation

- Read-only release inspection confirmed that the VM stayed on `cd5ff95b165b7c3c2478deafc3e062ba6193da0a`. The delivery timer is active and the controller backed off the failed revision. Broker provisioning succeeded, and the new application images have yet to be promoted.
- `rabbitmqctl list_queues` and `list_permissions` confirmed two empty quorum queues, zero stock consumers on the old release, and the expected publisher-only and consumer-only permissions. The installed controller hash matched accepted source, and the enable marker was present.
- `py -3 -B infra/edge/check_public.py` returned HTTPS 200 for the app and both assets, HTTP 308 to HTTPS, and all 12 health entries up. It also verified the expected route restrictions and unreachable internal service ports.
- A live stock movement and the two new broker connections still need to be verified after the fixed revision deploys. This rollout inserted no synthetic business data in Azure.

## Rollback and next steps

- Lahsen can review and merge PR #53 now that CI has passed. The active timer will then pick up the new main revision after its push CI passes and promote it only after image scans and Compose health checks succeed.
- Preserve the queues, outbox, inbox, and stock history if rolling back. Stop the delivery timer and pause publishing and consuming through the reviewed configuration before investigating rejected messages. Use the retained controller and previous release for recovery as needed. Rolling back images does not reverse stock movements.
- Check the first real maintenance part usage with the operator. Verify one stock movement for its event ID and inspect the dead-letter queue if it fails. The stock service records low-stock events. Alert delivery is separate work for the notification service.
- Mohamed can continue the frontend redesign on `mohamed`. Keep the first PR focused on existing workflows and use a few deliberate effects, with reduced-motion support.

References: [PR #51](https://github.com/LahsenAitOiahmane/LabSphere/pull/51), [main CI](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/42866212978), and [RabbitMQ runbook](https://github.com/LahsenAitOiahmane/LabSphere/blob/a0b68d58072b44fea8501a1174f13e09a3c28dc3/docs/rabbitmq-piece-used.md).
