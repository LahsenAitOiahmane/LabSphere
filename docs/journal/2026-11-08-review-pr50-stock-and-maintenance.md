# Review PR #50 stock and maintenance changes

Date 2026-11-08 (Africa/Casablanca, client date).

## Scope and evidence

The owner reported that a teammate updated a PR and asked for a summary and merge
recommendation. `gh pr list` identified Anas's open PR #50. `gh pr view`, `git fetch
origin main`, and `git fetch origin refs/pull/50/head` established base `aeba164` and
head `81312ebd823c5939e8a60ae76cd3558d245bea17`. Reviewed the 50-file merge-base diff in
a detached worktree. No added or changed file is empty or whitespace-only.
`git diff --check origin/main...HEAD` passed.

GitHub PR CI 42525762288 and branch CI 42525755322 passed on the exact head. Jira
linkage 42525762296 passed. Re-ran 31 delivery and four gateway proof helper unit
tests locally. The real local Keycloak/database gateway exercise is described in the
PR but has no execution evidence in its body. The signed JWT gateway test uses a test
JWKS and stub upstreams. No deployment was executed in this review.

## What changed

- Stock backend for products and chemical data, lots, receipts, FEFO consumption,
  adjustments, auditable ledger, transactional/idempotent balance handling, and
  expiry and low-stock outbox records. Stock V1 adds tables to schema `stock`.
- Explicit gateway paths, stock-only JDBC secret and role, private upstream URL,
  signed JWT and routing tests, README, OpenAPI and deployment instructions.
- Maintenance V2 adds and backfills the intervention resolver. The domain now refuses
  approval by either the assignee or the actual resolver. This change was added at
  the head but the PR body and deployment guide still describe stock-only migration
  and say independent approval is a separate follow-up.

## Findings and recommendation

Hold merge until the two P1 findings are addressed.

1. **P1. Public API can fabricate a maintenance stock event.** The gateway exposes
   `POST /api/v1/stock-events/piece-used`. The endpoint accepts event ID, intervention
   ID and product/quantity from the caller, and `applyPieceUsed` only checks the
   normal stock-handling role. `StockApiTest` confirms that a technician can supply
   an arbitrary intervention ID and decrement stock. An ID replay check cannot
   authenticate the event producer. Keep event ingestion on a trusted private
   consumer or service boundary, retain the documented manual consumption API and
   test that human callers cannot inject broker events.
2. **P1. Maintenance V2 breaks the advertised image-only rollback.** The V2 `NOT
   VALID` constraint still applies to new writes, including the previous service
   image's resolution update, which does not set `resolu_par`. If the candidate
   migrates maintenance but a different container fails, automatic rollback can
   restore old images while resolution updates fail. Use a backward-compatible
   migration and prove the previous writer after migration, or provide and exercise
   an explicit safe rollback procedure. Correct the description and deployment guide
   to list maintenance V2. [PostgreSQL 16 ALTER TABLE](https://www.postgresql.org/docs/16/sql-altertable.html).
   Reproduced on disposable PostgreSQL using a temporary `Pr50RollbackProbeTest`
   in the review worktree. The focused Maven test applied the actual V1 and V2
   migrations, created an in-progress fixture, then issued a resolution update
   with the previous writer's column set. PostgreSQL rejected it with
   `interventions_resolver_required`. The test passed by asserting that rejection.
3. **P2. Expiry scan can starve later lots.** `ExpiryService.scan` queries the first
   1,000 lots by expiry and ID, then skips already-alerted rows. Older qualifying
   lots remain in the same window and can permanently exclude later lots. Page
   through the due set or select pending alerts in SQL, with a test beyond the cap.
4. **P2. Include database health in stock readiness.** Stock enables probes but
   lacks the readiness `db` group already used by maintenance and calibration.
   Startup migration tests alone do not exercise readiness after DB connectivity loss.

Jira read-only check found SCRUM-90, SCRUM-91 and SCRUM-76 marked Done. SCRUM-91's
actual RabbitMQ publication/consumption criterion is still pending. This PR has an
inbox/use case and outbox records, no broker subscriber or publisher. Do not count
the HTTP event fixture as end-to-end RabbitMQ evidence.

## Change, cost and cleanup

Review only. No PR edits, Jira transitions, merge, controller update, or Azure migration.
No Azure cost change. Used only the review checkout, local tests and read-only CI/Jira.
Removed the temporary reproduction test and the clean, verified-contained review
worktree. The main workspace's existing changes were preserved.
