# Temporary Azure dev delivery during the GitHub Actions billing pause

Lahsen reported that GitHub Actions could not run until the next billing period. He asked for a temporary deployment solution. GitHub recorded billing failures before executing jobs in the preceding PR #59 investigation.

## Changes and actual commands

| Command or action | Purpose and result |
| --- | --- |
| `git fetch origin main sultan`, `gh api .../pulls/59`, and `git show origin/main:infra/delivery/delivery.py` | Confirmed PR #59 was open, the reviewed tree was `4fc29bd1a555b61536e6b1ffcfda3740a04534b6`, and the existing delivery controller required exact-main CI. |
| `git worktree add -b codex/temporary-dev-delivery .tools/temporary-dev-delivery origin/main` | Kept the temporary controller source, policy tests, and service unit together for inspection and removal. |
| `py -3 -B -m unittest discover -s infra/delivery -p 'test_*.py'` and `git diff --check` | All 33 delivery tests passed, including the temporary expiry and exact commit and tree checks. |
| SSH, `scp`, `sha256sum --check`, `install`, `systemd-analyze verify`, and `systemctl daemon-reload` | Installed the separate root-owned executable at `/opt/labsphere-delivery/temporary-delivery.py` and template at `/etc/systemd/system/labsphere-temporary-delivery@.service`. Both hashes matched the local files. The installation completed before a trailing PowerShell carriage return produced a shell exit error. The independent service checks confirmed installation and removal of staged files. |
| `systemctl start` and filtered `journalctl` on temporary instances | Matching current release and tree gave `DELIVERY_UNCHANGED`. An incorrect tree and the unmerged PR head were both rejected. Cleared the expected failed unit states with `systemctl reset-failed`. |
| `systemctl is-enabled`, `systemctl is-active`, and `git hash-object` on the original controller | Confirmed the automatic timer remains enabled and active and the original controller still matches its existing Git blob. |

## How it works

The operator starts one temporary systemd instance via SSH with sudo. The controller accepts the exact current remote `main` SHA and the independently reviewed Git tree hash. The temporary path uses operator approval in place of hosted CI and keeps the shared controller lock, authenticated source fetch, Docker builds, Maven verification, Trivy image scans, Compose health checks, and application rollback. It rechecks the current main SHA and expiry before promotion. Hosted source and integration checks are separate evidence and are not recreated by this service.

The manual path stops accepting releases at 00:00 Africa/Casablanca on 1 December 2026. It uses the existing Azure VM, GitHub read-only token, and Docker storage. There is no GitHub Actions billing or additional resource for the manual check. A deployment uses the VM's usual build and scan resources.

## Proposed first use after Lahsen merges PR #59

1. Confirm GitHub reports PR #59 merged and obtain its actual merge commit SHA. Check it is the current `main` tip.
2. Use the previously validated PR tree `4fc29bd1a555b61536e6b1ffcfda3740a04534b6`. The prior hosted run passed on identical contents, and 207 local frontend tests plus Chromium smoke checks passed on the resolved PR. If the merged tree differs, review and validate it before deployment.
3. On the VM, substitute the actual merge SHA in these commands.

```bash
sha=REPLACE_WITH_MERGED_MAIN_SHA
tree=4fc29bd1a555b61536e6b1ffcfda3740a04534b6
unit="labsphere-temporary-delivery@${sha}-${tree}.service"
sudo systemctl start --no-block "$unit"
sudo journalctl -fu "$unit"
```

Wait for `DELIVERY_HEALTHY <sha>`, then verify the HTTPS homepage and `/health/status`. The preflight did not deploy PR #59 because it was still open. For a later PR, run the applicable local checks on the reviewed tree and supply its hash together with the accepted main SHA.

## Cleanup and rollback

After GitHub Actions recovers, let any active manual deployment finish. Remove the two temporary installed files and run `sudo systemctl daemon-reload`. The date check disables the temporary deployment even if file cleanup is delayed. For an application rollback, prefer an owner-reviewed revert on main and use the available delivery path. The ordinary timer continues to enforce exact-main CI.
