# Project report and GitHub branch ownership enforcement

Date: 2026-10-15, Africa/Casablanca. Scope: report all recorded work; enforce
requested branch writers and sole-owner main integration. No cloud deployment.

## Authorization and sources

User requested a progress report, one branch per teammate, full owner control
and only Lahsen accepting merges to main. User subsequently selected publishing
the report to Confluence as well as keeping the repository copy.

Read AGENTS.md, status-report skill and full report templates. The skill prompted
scope/destination clarification, live Jira categorization and offering Confluence
publication. Scope is work so far, owner/team audience; no Confluence destination
was supplied. Used dated repository journals for historical operator outcomes;
did not claim a new live Azure audit. Reviewed current official GitHub docs because
access-control APIs and feature availability can change.

## Commands and operations executed

- `git status --short`, `git branch --show-current`, `git remote -v`, `rg --files`:
  clean initial worktree on lahsen; discover instructions, journals and policies.
- `gh api repos/LahsenAitOiahmane/LabSphere`, collaborators and branches: private
  User-owned repository, owner admin, three write collaborators; five branches.
  Verified exact usernames and numeric actor IDs before assigning restrictions.
- `gh api user`: authenticated owner; no token displayed; plan unavailable/null,
  so do not infer a plan purchase or claim an exact subscription tier.
- `gh api .../rulesets`: initially empty. `.../branches/main/protection` read the
  real existing strict CI/review settings before adding cumulative rules.
- `gh pr view 2`: open, not draft, REVIEW_REQUIRED; code/documentation commit
  0f1b42a has four successful required checks on both push and PR. CodeQL skipped.
- getAccessibleAtlassianResources: confirmed site and Jira/Confluence connections.
- Jira JQL `project = SCRUM AND (sprint = 16 OR key = SCRUM-73) ORDER BY key ASC`:
  live issue/status/assignee/priority snapshot, isLast=true. No issues transitioned
  or estimates/sprint dates/assignees changed by report generation.
- Atlassian discover: read full returned space operations; listConfluenceSpaces
  returned404 "Site temporarily unavailable". Primary searchConfluence for
  LabSphere also returned the same404. No publish succeeded or page created.
  Asked user for the space/page URL; no guessed destination or new space created.
- `gh api apps/dependabot`: verified GitHub-owned Dependabot app, slug dependabot,
  ID29110. Read-only identification, not an installed-app permission change.

## Settings changed and their purpose

Official current REST docs explicitly permit `actor_type: User`. The first
active creation for sultan succeeded and echoed the two exact intended User IDs;
there was no need to transfer the personal repository to an organization.

Used `apply_patch` to create JSON payloads, then
`gh api --method POST repos/LahsenAitOiahmane/LabSphere/rulesets`
with API version2026-03-10 and `--input <exact JSON path>`.
Initial sultan payload was staged in ignored .tools; the identical maintained
source is now `.github/rulesets/branch-sultan.json`. Other payloads used that
tracked-source directory directly. Stopped-on-error guards were used in the
multi-file creation loop; no request was blindly retried or duplicated.

| Created rule | ID | Purpose |
|---|---|---|
| ownership - sultan | 25171623 | Owner108772283 + Sultan189896422; exact branch |
| ownership - mohamed | 25171671 | Owner + MAITO465187862904; exact branch |
| ownership - anas | 25171673 | Owner + 4n4s2l2rn256844771; exact branch |
| ownership - owner-only remaining branches | 25171676 | Owner only; all branches except those three |
| branch history safety | 25171678 | All branches: prevent teammate force pushes/deletions |
| release tags - owner only | 25171740 | Prevent teammate release-tag creation/update/deletion |

All returned enforcement=active. Explicit owner User bypass is limited to each
new ruleset; it does not bypass classic main protection. No broad write-role,
team, app, deploy-key or administrator-role bypass added. Current collaborators
keep repository read/write roles because GitHub uses those for normal PR/review
capabilities; the server-side ref rules restrict their branch writes.

No existing branch or tag was deleted, renamed, created, force-pushed or merged.
No CODEOWNERS change was needed: peer review stays possible while only the owner
can perform the final main merge. Sole-owner CODEOWNERS would risk making the
owner's own PR impossible to approve independently.

## Validation results

GET each new ruleset confirmed active enforcement, targets and exact bypass IDs.
GET rules/branches for main, lahsen, sultan, mohamed, anas,
feature/unauthorized-example and dependabot/example confirmed one applicable
ownership update rule plus the global safety rule. Comparing the live bypass
actors produced the intended human matrix: each teammate only their branch,
owner all branches. Representative future/nested names are covered without
creating them. No impersonation or forbidden push used.

Main protection readback still has four strict checks, one approval, code-owner
review setting, last-push approval, stale-review dismissal, conversation
resolution, linear history, admin enforcement, no force and no deletion. No
review gate, check or administrator enforcement was weakened. Readback establishes
configuration, not an end-user credential-based rejection test.

Branches before/after rules were unchanged: main5e459f2, lahsen0f1b42a;
anas/mohamed/sultan03c3fa7. No Azure/SSH commands ran. No secrets were logged.

Ran an additional assertion loop over the live effective ownership rules for six
current/representative branch names: exactly one update rule, enforcement active,
only expected User actors with always mode, sorted IDs equal the expected mapping,
and global non-fast-forward safety present. All six returned OWNERSHIP_VERIFIED.
Tag ruleset readback confirmed active owner-only actors/targets as well.

Added SCRUM-67 evidence comment10033, preserving In Review and describing review,
Confluence and bot-exception boundaries. Parsed all six source JSON files with
ConvertFrom-Json; git diff --check and staged whitespace validation passed.
Git emitted only the known README CRLF-to-LF normalization warning. One journal
patch initially missed its context and made no change; corrected exact context.

## Report, files and problems

Created docs/reports/2026-10-15-project-progress.md with implementation evidence,
operator/user attribution, ten-issue S0 snapshot, CI links, limits, risks/cost
assumptions and logical next steps. Added docs/github/branch-access-policy.md
and six JSON sources. README policy text must match the final actual settings.

Confluence publication is blocked by the service404, not treated as successful.
Keep the Markdown report ready rather than create unrelated content elsewhere.

The owner-only catchall initially blocks automated Dependabot branches. Explained
the impact and asked whether to add a narrowly scoped verified-app exception;
do not claim dependency-update creation works until that is resolved. No broad
app bypass should be added to main or other human branches.

Later follow-up: user approved the scoped Dependabot exception. See
2026-10-15-scoped-dependabot-branch-permissions.md for the separate creation,
catchall/safety exclusions, validation and updated policy. Original six rules
and their initial behavior above remain a historical record, not the final bot
permission snapshot.

## Cost, rollback and next steps

No Azure resource, paid GitHub plan, repository visibility or ownership change.
Ruleset API accepted active settings under the existing entitlement. CI minutes
and artifacts may consume existing private-repository allowances after publishing
source/docs. No actual cloud bill/credit balance queried.

Rollback, only if requested: inspect the exact IDs/targets above, then disable
only these added rulesets. Preserve classic main protection and all source/history.
No destructive cleanup is needed. Source JSON is documentation/reproducibility,
not an auto-applying GitHub Actions workflow. Never automatically apply privileged
settings from an untrusted PR.

Next: publish the scoped source/docs normally on lahsen, review CI for its exact
head, keep PR2 open for independent approval, and update SCRUM-67 with real
enforcement evidence without marking it Done. Resolve Confluence access and
destination before publishing. Teammates can validate normal own-branch pushes
with their own identities; owner alone merges accepted PRs through main gates.

Publication sequence: explicit git add -- for README, the six JSON files,
policy/report/this journal; inspect git diff --cached --check and --stat;
git commit -m "security(repo): enforce per-developer branch ownership", then
git push origin HEAD:lahsen. No blind all-file staging, force push, direct main
write or merge. CI links already in the report refer to the earlier verified
head; new source/docs publication triggers separate checks.
