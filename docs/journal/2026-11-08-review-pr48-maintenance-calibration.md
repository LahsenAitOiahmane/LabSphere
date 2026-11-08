# Review PR #48 and verify Azure delivery

Date 2026-11-08 (Africa/Casablanca).

## Request and scope

The owner reported accepting and merging a teammate's backend PR. Review the merged changes, identify empty files or missing documentation, add the central documentation, and verify the Azure build and release. GitHub independently confirmed PR #48 was merged at 17:29:09 UTC (18:29:09 Casablanca), producing `b6f66635397e4e83f81207240880b9ae8870742a`.

## Execution and evidence

- `gh pr list`, `gh pr view 48`, and `gh run list` identified the merged PR, its maintenance and calibration commits, and the exact main workflow run. `gh run view 42505189557` and the Backend quality job log confirmed all four main gates succeeded, with both Java modules reporting Maven reactor success. Embedded PostgreSQL tests, coverage and dependency/runtime vulnerability checks were part of the backend job. No new test run was required locally to establish that result.
- `git fetch origin main`, `git diff --name-status 315bad3 b6f6663`, and `git diff --check` established the exact merged delta. Created detached worktree `.tools/review-pr48-b6f6663` for source inspection. A PowerShell file inventory checked all 88 added/modified paths for zero bytes or whitespace only and found none. Both module READMEs and OpenAPI contracts were included. The PR had no central `docs/` changes.
- Read service configs, key domain/application paths, integration tests, Flyway migrations and the gateway/delivery configuration. The modules contain real workflow code. The installed controller and repo manifest do not configure the two new databases or equipment upstreams. The gateway has equipment routes only. Further acceptance gaps and review coverage are in [the PR review](../reviews/2026-11-08-pr48-backend-review.md).
- Used known-host checked SSH to query `systemctl show`, filter delivery journal markers, inspect exact candidate image tags, and read only release/health/scan metadata. The two DB secret paths exist on the host. No secret values were read or printed. The SSH probe's `rg` command was unavailable on Ubuntu, so `grep -Eq` confirmed the installed controller lacks the two DB configuration keys. A PowerShell path-glob parse error was corrected with an `rg -g` search.
- `py -3 -B infra/edge/check_public.py` passed trusted HTTPS, HTTP redirect, all 12 public health statuses, and internal port isolation on the previous release `315bad3`. The review distinguishes the public health dashboard from image revision evidence. Backup verification already existed from 17:07:40 UTC that day.
- Added the central review and linked it from the root README. These changes are local in the working checkout. Previous task journals were preserved.
- Jira comments 10173–10177 on SCRUM-82, SCRUM-83, SCRUM-85, SCRUM-86 and SCRUM-87 record exact CI evidence and item-specific remaining work. All five issues remain In Review.

## Deployment and recovery

The installed controller began its normal candidate attempt at 17:36:21 UTC after waiting for main CI. All eight images were built and all eight scan success summaries were present. The `compose.json` candidate was written. The service then exited 1 with `DELIVERY_FAILED candidate failed; prior release restored or initial candidate stopped`.

A read-only Python probe over SSH checked exact image tags, scan summaries, `current.json`, and selected container labels and status. Both service containers returned to `315bad3`; current state also remained `315bad3`. The candidate manifest was checked for the presence of the per-service JDBC settings, secret mounts and equipment upstream, all absent. A `psql` query of `information_schema.tables` in `cac` returned zero base tables across the maintenance and calibration schemas. The original candidate container error was not preserved in the observed evidence. The generic failure marker and the confirmed wiring defect are recorded separately.

The public health feed briefly reported Java services as unknown during container recreation. Subsequent SSH inspection confirmed all 12 containers healthy at 17:43:57 UTC (18:43:57 Casablanca), and `/health/status` returned all 12 up with a fresh snapshot from 17:43:35 UTC. Delivery and health timers were active. Jira comment 10178 on SCRUM-82 records this outcome for the five affected stories.

The existing delivery policy keeps a recorded previous Compose manifest for rollback. The reviewer did not trigger deployment, replace the controller, change VM configuration, or edit the merged service code. The review added no paid resources. Existing VM build/scan and GitHub CI consumption applies.

Verified the temporary review worktree resolved inside the repository and was clean, then removed it with `git worktree remove`. Final `git diff --check` passed. The review and journal remain available in the main workspace checkout.

## Proposed next steps

Prepare a reviewed follow-up for service-specific database secret mounts, JDBC and equipment addresses, and an explicit gateway route allowlist. Review and install the accepted controller separately using the runbook. Verify migrations and authenticated workflows on the promoted revision, then address the Jira acceptance gaps. Preserve service isolation and keep a verified backup before applying migrations.
