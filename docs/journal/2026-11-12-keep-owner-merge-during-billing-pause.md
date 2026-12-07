# Keep owner merges available during the GitHub Actions billing pause

Lahsen reported that incoming PR #64 was blocked even though he had approved it. The earlier owner bypass had been closed after PR #59, so the same billing failure blocked the next merge.

## Commands and results

| Command or action | Purpose and result |
| --- | --- |
| `gh api user`, `gh api .../collaborators`, and `gh api .../rulesets/25171676` | Verified Lahsen is the sole repository administrator and sole bypass actor for updates to main. Sultan, Mohamed, and Anas have write roles. |
| `gh api .../pulls/64`, `gh pr view 64`, `gh pr checks 64`, and `gh run view 43201462592` | Confirmed that PR #64 is conflict-free, has an owner approval on head `94ff566f1e11dfc23b3c805fc66d0b9dc66ee7e5`, and Actions failed to start due to billing. The 42-file change includes the public landing page and role-based workspace. This task inspected merge permissions and CI status. |
| `gh api --method DELETE repos/LahsenAitOiahmane/LabSphere/branches/main/protection/enforce_admins` | Enabled classic branch protection bypass for the repository administrator throughout the temporary billing pause. The endpoint changes the admin enforcement flag only. |
| Re-read the classic branch rule and owner ruleset | Verified admin enforcement is off, the four required status checks and strict mode are still configured, and the owner ruleset still restricts updates to main to Lahsen. |

The GitHub flag has no automatic expiry. Restore it when Actions runs again or at the planned end of the temporary period on 1 December 2026, whichever comes first. The temporary Azure deployment has its own expiry. This task changed no Azure resource and incurred no additional cost.

## Merge and restore

Lahsen can refresh PR #64 and use **Merge without waiting for requirements to be met**, then **Bypass rules and merge (squash)**. Use the temporary Azure path after reviewing and validating the exact merged source tree. The normal Azure timer still requires passing hosted CI.

Restore admin enforcement with:

```powershell
gh api --method POST repos/LahsenAitOiahmane/LabSphere/branches/main/protection/enforce_admins --jq .enabled
```

Verify that the command returns true. [PR #64](https://github.com/LahsenAitOiahmane/LabSphere/pull/64) · [Billing-blocked CI](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/43201462592) · [Temporary Azure delivery](2026-11-12-temporary-azure-dev-delivery.md)
