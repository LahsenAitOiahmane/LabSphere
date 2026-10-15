# GitHub branch ownership and main integration policy

Applied: 2026-10-15. Repository: LahsenAitOiahmane/LabSphere (private, personal).
These are active GitHub settings, not a commit-message convention or client hook.
JSON sources are in `.github/rulesets`; committing them does not apply settings.

## People and permissions

| Login | GitHub user ID | Own branch | Can merge to main? |
|---|---|---|---|
| Sultan-zd | 189896422 | sultan | No |
| MAITO465 | 187862904 | mohamed | No |
| 4n4s2l2rn | 256844771 | anas | No |
| LahsenAitOiahmane | 108772283 | lahsen; can update all branches | Yes, subject to main gates |

Accounts/IDs came from the live collaborator API, not display-name guesses.
Teammates retain repository-wide read and collaborator capabilities such as PR
review. Branch restrictions are not per-branch read permissions, file ACLs or
removal of every repository write-role capability (for example Actions controls).
Do not share the owner's token/key/account: GitHub authorizes the authenticated
pusher, not the commit author name/email. Use individual accounts and MFA.

## Rulesets

| Rule | Server ID | Target / allowed ownership bypass |
|---|---|---|
| ownership - sultan | 25171623 | exact sultan; owner + Sultan-zd |
| ownership - mohamed | 25171671 | exact mohamed; owner + MAITO465 |
| ownership - anas | 25171673 | exact anas; owner + 4n4s2l2rn |
| ownership - owner-only remaining branches | 25171676 | all other human branches; owner only; excludes protected bot namespace |
| branch history safety | 25171678 | human/other branches: no force update/deletion for teammates; owner bypass |
| release tags - owner only | 25171740 | all tags: creation/update/deletion owner only |
| ownership - Dependabot namespace | 25172031 | dependabot/** only; owner + verified Integration29110 |

Ownership rules restrict creation, updates and deletion using explicit User
actors. The separate safety rule also prevents each teammate from force-pushing
or deleting their own branch. The owner bypass applies only to these new narrow
ownership/safety rules; it does not bypass the separate classic main protection.
Unknown/new human branch names, including nested feature branches, are owner-only.
After explicit approval, Dependabot app29110 (verified GitHub-owned slug
dependabot) may manage only its namespace. The actual recursive GitHub pattern
is refs/heads/dependabot/**/*, verified against shallow and nested branch names.
The global safety/catchall rules exclude that namespace so the app can perform
its normal update/rebase/delete lifecycle. Its dedicated ownership rule still
blocks all three teammates from writing there. No app bypass applies to main,
human branches or tags. This is not proof that a scheduled update job has run.
Do not broadly allow the write role, all apps, or all actors.

## Pull requests and reviews

1. Work on the exact assigned branch. Fetch and merge current main into it when
   needed; use normal pushes, not history rewriting.
2. Open a PR from that branch to main, using the real SCRUM key in its title.
3. CI must pass and review conversations must be resolved. The main branch must
   be up to date according to its strict checks.
4. Obtain one independent approval. Existing CODEOWNERS/review settings remain;
   peers can review the owner's PR because GitHub disallows self-approval.
5. Only Lahsen performs the final squash merge. Peer approval does not grant
   anyone else permission to write/merge main.

Main's existing PR, four required checks, last-push approval, stale-review
dismissal, code-owner review setting, admin enforcement, linear history and
no-force/no-deletion requirements remain intact. This policy does not authorize
direct owner pushes to main, administrator bypass of those gates or any merge.

## Validation and maintenance

Read back each ruleset and its active state with GitHub CLI:

```powershell
gh api repos/LahsenAitOiahmane/LabSphere/rulesets
gh api repos/LahsenAitOiahmane/LabSphere/rulesets/25171623
gh api repos/LahsenAitOiahmane/LabSphere/rules/branches/main
gh api repos/LahsenAitOiahmane/LabSphere/rules/branches/sultan
gh api repos/LahsenAitOiahmane/LabSphere/branches/main/protection
```

Repeat for each known and representative nested/new branch. Effective rules
must include exactly the intended ownership rule plus history safety; inspect
its bypass User IDs, not just the word protected on a branch. Tags use their
separate active ruleset. Record validation in a new task journal.

Configuration readback was performed. No teammate identity was impersonated or
forbidden write attempted. Teammates should confirm a normal own-branch push
works and report any unexpected denial; do not test by changing another user's
branch or sharing credentials. A no-op/dry-run push is not proof of rejected
cross-branch authorization.

If changing ownership, resolve the new collaborator's actual ID, review a minimal
ruleset change, apply with repository administration and re-read the effective
rules. If rollback is authorized, disable only the identified new ruleset after
checking its target and impact; preserve classic main protection. Do not delete
branches, rewrite Git history, transfer ownership or change a paid plan as repair.

## Official references

- [Rules REST API: explicit User bypass actors and restrict-update rules](https://docs.github.com/en/rest/repos/rules#create-a-repository-ruleset).
- [Rules available for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets).
- [Protected branch review/check behavior](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).
- [Personal-repository collaborator and owner permissions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository).
