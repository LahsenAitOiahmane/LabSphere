# Unblock the owner merge for PR #59

Lahsen showed a GitHub screenshot with a recorded approval, nine failed checks, and a disabled merge button. This followed the temporary Azure delivery setup for the GitHub Actions billing pause.

## Commands and results

| Command or action | Purpose and result |
| --- | --- |
| `gh api user`, repository permissions, collaborator listing, and ruleset reads | Confirmed Lahsen is the sole repository administrator and the only actor authorized by the active owner ruleset to update `main`. The three teammates have write roles and cannot bypass that ruleset. |
| `gh api .../branches/main/protection`, `gh pr view 59`, and `gh run view 43189005700` | Confirmed classic protections were enforced for administrators, all four required checks were configured, and GitHub billing stopped jobs before they ran. PR #59 was conflict-free and had Lahsen's approval on head `48db8a09af0712ba4283c032f1045e4d9fa0158f`, whose reviewed tree is `4fc29bd1a555b61536e6b1ffcfda3740a04534b6`. |
| `gh api --method DELETE repos/LahsenAitOiahmane/LabSphere/branches/main/protection/enforce_admins` | Temporarily let the sole admin use GitHub's bypass when merging. This endpoint updates admin enforcement and leaves the classic branch rule in place. |
| Follow-up reads of classic protection and ruleset `25171676` | Verified admin enforcement is false, the four required check names and strict mode are still configured, the pull request rule is present, and Lahsen is still the only ruleset bypass actor for updates to `main`. |

## Owner merge and restoration

GitHub recorded Lahsen's merge at 10:41:06 Casablanca time. `git fetch origin main`, `git log`, and `git diff --exit-code 48db8a0 origin/main` confirmed current main is `1daf2a4802f0f6c1f27940809d78f5407178ab46` and matches the tested tree. Restored strict admin enforcement with:

```powershell
gh api --method POST repos/LahsenAitOiahmane/LabSphere/branches/main/protection/enforce_admins --jq .enabled
```

The endpoint returned true. A separate read confirmed admin enforcement, strict mode, and all four checks are active.

## Azure deployment

- Queued the installed temporary unit with the exact merged SHA and reviewed tree. The first start coincided with the normal timer poll and exited before creating a release directory. The shared delivery lock was free after the normal poll exited.
- Stopped the normal timer for the operator window, cleared the temporary unit's expected failed state, and started the temporary unit again with `systemctl start --no-block`. The controller recorded `DELIVERY_HEALTHY 1daf2a4802f0f6c1f27940809d78f5407178ab46` at 10:43:29 Casablanca time.
- Restarted the ordinary timer and verified it is enabled and active. Read the release manifest, per-image Trivy summaries, and Docker metadata. All eight application images are running at the merged revision and healthy, with passing scans. The previous release recorded for rollback is `9eacdba5f6cb2aff3ee50f5e2adbeaf2fdbca3d1`.
- Chromium verified the public HTTPS homepage at desktop and mobile widths, including the new image, sidebar controls, and equipment link. `py -3 -B infra/edge/check_public.py` verified HTTPS routing and closed internal ports. Its first health snapshot still showed seven services as unknown during rollout. A fresh `Invoke-RestMethod` request returned all 12 services up.
- The temporary unit uses the existing VM and image build resources. GitHub billing was not changed.

Future billing-pause deployments can use the existing [temporary Azure procedure](2026-11-12-temporary-azure-dev-delivery.md) for the exact owner-merged SHA and reviewed tree. If a manual start coincides with the normal poll, wait for the poll to finish before restarting the temporary unit. A release rollback can follow the reviewed source revert through the same delivery path.

[PR #59](https://github.com/LahsenAitOiahmane/LabSphere/pull/59) · [GitHub admin enforcement API](https://docs.github.com/en/rest/branches/branch-protection#set-admin-branch-protection)
