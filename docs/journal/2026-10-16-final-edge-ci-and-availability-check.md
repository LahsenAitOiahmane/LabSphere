# Final edge CI and resumed availability check

Date: 2026-10-16, Africa/Casablanca client date. Explicit clock timestamps below
are UTC as returned by the clock tool; no host-local offset inferred.

## Request and actual commands

Continued the existing developer handoff/public preview/Jira reconciliation task
after the owner's "continue". Earlier full execution journal remains
2026-10-16-developer-handoff-public-web-and-jira.md; this entry records the final
results and newly observed availability boundary without changing tested source.

- `gh pr view22` with state/head/check rollup/mergeable/mergedAt: verify final
  exact head, not older green checks. OPEN/MERGEABLE, mergedAt null.
- Finished existing `gh run watch38969195838 --interval30 --exit-status`: exit0.
- `gh run view38969195838` and `gh run view38969188567`, JSON head/status/jobs:
  both SUCCESS at2e7e73f5327fb93a7766b7c31c25345ecf285bd3; each four required
  jobs Backend quality/Frontend quality/Platform safety/Secret scan SUCCESS.
  Metadata38969195902 SUCCESS; CodeQL38969195928 SKIPPED, not passed.
- `git status --short`: initially clean, no source or main mutation.
- Jira115 comment10088 records exact final CI, source hash/runtime historical
  proof and owner acceptance pending; no status transition.
- Fresh Confluence full HTML read with snapshot token, prepend final CI result
  preserving all existing body; saved version3, full readback succeeds.
- Clock tool23:49:31 UTC on16/10/2026. New `python -B infra/edge/check_public.py`
  failed with HTTP connection timeout15s. Pinned BatchMode/IdentitiesOnly/
  StrictHostKeyChecking SSH with ConnectTimeout10 also timed out on port22.
  Shell continued to git status, so the shell's final zero exit does NOT mean
  either network probe passed. Individual failure output is the authoritative
  evidence. No key/token values read or printed.

## Findings and changes

Source/CI implementation is verified; PR22 is not merged. Earlier actual UI
rendering/public assets200 and eight healthy exact-main containers were verified
before the pause. Latest HTTP+SSH availability now fails; do not misrepresent the
earlier proof as current reachability. Configured VM23:00 Morocco auto-shutdown
is a plausible explanation, not a management-plane-confirmed power state.
No Azure management session is available, no restart attempted, no NSG or key
changes, no user data deleted, and no CI protection bypass.

Added Jira115 follow-up documenting the new timeout and required power/IP check;
prepended Confluence availability warning preserving CI results and all history.
Created only this new local journal. Keep it outside the already green PR head
until next normal documentation update; do not invalidate CI by claiming an
untested changed head. Previously committed implementation journal points to
Jira115 for the exact final CI result.

## User-reported versus proposed execution

No user power-state confirmation yet. Proposed only: Azure Portal ->
vm-labsphere-dev-01 -> Overview -> check power state/current public IP; if
Stopped/deallocated, start it and confirm current IP. Then repeat read-only
public smoke, SSH, Nginx/timer/container health and exact-main checks. If already
Running, investigate effective NSG/current IP and guest service without resetting
keys or changing broad access. Do not disable auto-shutdown or increase cost
silently; changing availability schedule needs an explicit user decision.

## Cost, rollback and cleanup

Checks/wiki/Jira updates add no Azure resources. Starting the VM would resume
allocated compute charges; not performed here. Existing storage/IP may still
bill when deallocated; budget remains unverified/alerts not a cap. No runtime
change to roll back. Documentation has version/comment history; no deletion
required. Source/CI remains fixed at the green PR head above.

## Next steps

Owner checks/starts VM and confirms IP; revalidate live availability. Owner alone
reviews/merges PR22 after green CI, then verify the new main deployment and
synchronize accepted changes normally. HTTPS/OIDC, IaC113, budget118, SSH119,
off-VM recovery103 and full observability/features remain tracked, not Done.
