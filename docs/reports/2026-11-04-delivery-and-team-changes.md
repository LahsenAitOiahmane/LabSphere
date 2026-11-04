# Delivery repair and preserved developer contribution

Checkpoint: 2026-11-04, Africa/Casablanca. This is a dated implementation/evidence
record, not a declaration that the new main or patch is already deployed.

## Accepted team changes

Main now contains Sultan-zd's equipment-search contribution, most recently accepted
in [PR30](https://github.com/LahsenAitOiahmane/LabSphere/pull/30), commit
`151d2d1c690038c1d33a78009c414551d60dafde`. PR29 was the earlier same-day merge.
The owner's review branch was merged from current main without resetting history
or overwriting any developer branch. This repair does not edit the feature files.

The contribution includes:

- EquipmentSearch component, explicit synthetic-demo activation, filters,
  pagination and empty state; no silent fixture fallback for failed real APIs.
- URL/history synchronization, document title/focus handling and responsive CSS.
- New component/adapter tests and expanded frontend coverage inventory.
- Proposed API contract, optional Playwright/axe check script, and developer
  journals/guide describing SCRUM-75/78 scope and outstanding integration work.

Read [Sultan's guide](../SULTAN-SCRUM-75-78.md),
[candidate contract](../contracts/equipment-search.md) and
[his validation journal](../journal/2026-11-04-sultan-jira-criteria.md).
His journal reports Linux typecheck/lint/format/tests/build success, but browser
execution blocked by missing system libraries; those are author-reported results,
not fresh browser checks by this repair task. API contract agreement, actual
backend/auth integration and complete responsive/accessibility acceptance remain
separate work. Do not mark full business stories Done from demo/CI evidence alone.

## What actually stopped delivery

GitHub CI on earlier main7c39e0c succeeded. The VM timer was nevertheless unable
to promote that release: the backend image scan found High-severity
`libbrotli1` CVE-2026-111497, installed1.0.9-2build6, fixed1.0.9-2ubuntu0.1.
[Ubuntu confirms the Jammy fix](https://ubuntu.com/security/CVE-2026-111497).
This is the Ubuntu22.04 container base, not the Ubuntu24.04 host.

Read-only guest evidence showed recurring scan failures and thirty-minute retry
backoff; current.json remained main`cc76e43`, twelve old-release/dependency
containers healthy, persistent disk106GiB available. SSH initially timed out;
after the user's screenshot showed an updated Allow22 rule, SSH succeeded. Exact
previous SSH cause is not proven. SourceAny on SSH remains an exposure to restrict
to authorized administrator IPs or approved private access; no agent NSG edit.

## Repair prepared for owner review

Both backend image recipes retain the pinned Java21 base and now upgrade/assert
the fixed Brotli version along with the existing OpenSSL patch. Named runtime-base
stages let CI build and scan the actual OS layer before main acceptance, closing
the gap where only packaged Java dependencies were scanned in hosted CI.
Regression tests guard recipe parity, minimum versions and fail-closed CI settings.
The full VM image scans, main-only source gate and health/rollback policy remain.

This is still **3 Actions workflows**, **4 required CI jobs**, and **1 VM delivery
pipeline**; no new runner, Azure resource, paid licence or deployment secret.
Local Docker Desktop engine is unavailable, so real Linux image validation must
come from the PR's CI, not a claimed local Docker success. Exact PR/head/check
results are recorded in the [repair journal](../journal/2026-11-04-fix-brotli-runtime-delivery.md).

## Operator acceptance and verification

Owner reviews and merges only after required checks pass. Normal main push CI
then qualifies its exact SHA for the existing VM timer. It may coalesce newer
accepted revisions; this is polling, not an immediate webhook. Never disable the
scan to make the interface update, and do not deploy a personal branch manually.

After merge, verify safe controller status markers, current.json exact SHA,
application image identities, public HTML/assets, twelve-service health and
feature behavior. A healthy old deployment does not prove release freshness.
This preparation has not deployed an unaccepted patch or changed live containers.
VM auto-shutdown23:00 Morocco remains an availability limitation. Credential,
certificate, patch, backup and disk-retention operations still require ownership.

## Record of this incident

- [Initial delivery diagnosis](../journal/2026-11-04-diagnose-main-to-vm-delivery.md)
- [SSH-only reachability check](../journal/2026-11-04-vm-ssh-connectivity-check.md)
- [Post-NSG restored access and scan evidence](../journal/2026-11-04-post-nsg-screenshot-connectivity.md)
- [Patch/tests/PR journal](../journal/2026-11-04-fix-brotli-runtime-delivery.md)

No developer work discarded and no branch forcibly synchronized during this
repair. Normal rollback is an owner-reviewed source revert through the same
gates; do not restore a known-vulnerable runtime merely to clear the queue.
