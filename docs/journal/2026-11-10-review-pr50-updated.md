# Re-review PR #50 after Anas's fixes

Date 2026-11-10 (Africa/Casablanca).

`gh pr view 50`, `git fetch origin main refs/pull/50/head`, and `git diff`
confirmed the PR remains open at `4a9677a6dbb7006539e23f120635eda2ff538ebf` over
main `aeba164`. Reviewed the delta from `81312eb` and confirmed the base is an
ancestor and `git diff --check` passes. GitHub reports `MERGEABLE` and
`mergeStateStatus=BLOCKED`. The cause of the protection block was not established.

Both prior P1 findings are addressed. The stock event route was removed from
the gateway, service controller, and public API contract. The authenticated
gateway regression checks rejected attempts and preserved manual stock consumption.
Maintenance V2 now derives the resolver from status history and no longer requires
the old writer to populate the new column. The rollback regression applies V2 on
disposable PostgreSQL, validates the V1 migration set, and runs the old SQL write
sequence for resolution and independent approval. It does not boot the previous
container image. The deployment guide now lists both migrations.

`gh run list` and `gh run view` verified PR CI 42854097445, push CI 42853858936,
and Jira linkage 42854097529 passed on the updated revision. The PR backend job
log confirms the rollback, signed-token gateway, route, and stock API tests ran
and passed. No tests were run against Azure.

Inspected secret scan exceptions against Git history without printing credential
values. A line regex matches the exact synthetic test UUID present in historical
commit `1cb09b62`. The current test generates a UUID at runtime. The separate
`.gitleaksignore` fingerprint points at a different commit and its cited line
does not contain the UUID. The initial direct fingerprint comparison failed
because of that mismatch. Remove the stale fingerprint and keep any necessary
historical exception limited to its test fixture. The PR body still describes
stock-only schema changes, while the checked-in deployment guide lists V2.

Recommendation is to proceed for development once normal GitHub merge protection
permits it. Before Azure rollout, use the reviewed delivery controller, verify
the existing backup, and check both migrations and the stock route. RabbitMQ
delivery, expiry batch pagination, and stock database readiness remain follow-ups.
No code, PR, Jira, or Azure state was changed. No cost impact or cleanup required.
