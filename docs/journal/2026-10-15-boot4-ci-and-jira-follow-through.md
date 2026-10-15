# Boot 4 GitHub validation and Jira follow-through

Date: 2026-10-15 (Africa/Casablanca). Status: in progress.

## Authorization and scope

The user approved proceeding with GitHub validation after the local Spring Boot
4.1.1 / Java 21 migration and explicitly requested keeping Jira updated. Publish
the reviewed S0 foundation changes to the existing personal branch `lahsen`, run
the real checks and prepare independent review. Do not push directly to `main`,
merge without an independent approval, weaken security gates, close S0, deploy
applications or change Azure resources. Existing team assignments are preserved.

The prior foundation quality/review fixes are still uncommitted in this checkout.
They were produced during the preceding project tasks: review ownership, line
endings, generated-file exclusions, frontend dependency/font/nginx refinements,
documentation and the backend migration/security regressions. Inspect and include
these known changes explicitly; do not use a blind `git add .`.

## Initial evidence and commands

- Read AGENTS.md, the Jira status-report skill and its team-report template.
  Scope: current LabSphere S0, team audience, this implementation session.
  Confluence publication offered, not performed without a destination/choice.
- `git status --short`, `git diff --stat`, scoped `git diff`, `git log`,
  `git branch --show-current`: identify changes and preserve prior work.
- `git ls-remote origin refs/heads/lahsen refs/heads/main`: remote personal branch
  is 7f697b5; main is 5e459f2. No open PR returned by `gh pr list`.
- `gh auth status`: authenticated repository owner; no credentials copied.
- `gh api .../branches/main/protection`: main requires four strict quality checks,
  one independent approval and admin enforcement. Preserve these protections.
- Read Jira SCRUM-67/70/71 and current sprint issue inventory; preserve acceptance,
  assignees and sprint placement. SCRUM-70 still names Boot 3.5; the user-approved
  baseline is now Boot 4.1.1. SCRUM-71 remains In Progress after the earlier scan
  failure. Existing security issue SCRUM-73 is reused for evidence, not duplicated.

## Execution and validation

Jira: SCRUM-70 title now explicitly says Spring Boot 4.1.1 / Java 21, preserving
description/assignee/status. Added local-validation/blocker comments 10017 to
SCRUM-70, 10018 to SCRUM-71, and 10019 to SCRUM-73. No Done transitions.
Current S0 query returns nine visible issues, including four existing Done
operator tasks. SCRUM-72 is no longer visible and a direct read returns404;
this does not establish whether it was deleted or access changed. Do not recreate
or move it speculatively. Earlier six-issue inventories are historical snapshots.

Actionlint passed for both workflows (ShellCheck/Pyflakes disabled locally, not
claimed executed); Gitleaks redacted checkout scan found no leaks; Compose config
validation passed without starting services. Frontend checks are being rerun.
Main protection read-back still confirms strict checks and independent review.
Updated README's stale bootstrap-only protection/ownership text to actual state.

Frontend rerun passed: typecheck, ESLint, Prettier, 2 tests, production build and
npm audit (0 vulnerabilities). Explicit `git add -- <known paths>` staged48 known
files; staged diff/check inspected. `git commit` created095d149e8cb4f589c20dc7c5ecbfc6a35dc129c4;
`git push origin HEAD:lahsen` succeeded without force. No direct main write.

`gh pr create --base main --head lahsen --draft --body-file .tools/boot4-pr-body.md`
created https://github.com/LahsenAitOiahmane/LabSphere/pull/2; attached to this chat.
The PR necessarily includes earlier personal-branch foundation commits not yet in
main, disclosed in its body. Initial push run38751367095 and PR run38751478915
started. Frontend, Platform safety and Secret scan succeeded on the initial push;
backend was still building. CodeQL's optional analyze job was skipped, not passed.
Added SCRUM-67 evidence comment10020 with protection, commit, draft PR and CI URLs.

Strict protection reports the branch behind main. `git log HEAD..origin/main` and
`git diff HEAD...origin/main` show only earlier merge commit5e459f2, no new file
content. Merge origin/main into the personal branch with `git merge --no-commit`
then a normal commit, not rebase/force-push. Main remains untouched; eventual PR
integration must use squash to preserve main's required linear history.

Found a generated frontend/tsconfig.tsbuildinfo already tracked by the bootstrap
commit despite the new ignore rule. `git rm --cached -- frontend/tsconfig.tsbuildinfo`
stops tracking only; the local cache remains, and prior content remains in Git
history. This prevents stale generated compiler state from entering a clean CI
checkout; no source or user data is deleted.

Synchronized head8ea2676 PR/push CI failed the vulnerability step after Maven
passed:8 High/Critical Tomcat/Jackson findings. Added Jira comments10022/10023;
patched same-line dependencies and added true archive scan coverage under
commit6225db7. Its POM and archive scans found0 High/Critical findings, but a new
coverage guard failed because Trivy reports aggregated Java package paths rather
than per-JAR targets. Corrected the guard, expanded its tests to7 passing cases,
and replayed it successfully against the downloaded real report for all7 apps.
See the separate dependency-remediation journal for exact evidence and limitations.

SCRUM-58 comment10021 records the unavailable infrastructure story and asks for
administrator audit; user says they did not remove it. Separate visibility journal
records key+ID404, complete visible inventory, limited search and unauthenticated
browser fallback. No replacement created and no S0 requirement silently dropped.

Pending: corrected-head CI results, independent review and final Jira receipts.
The preceding migration journal
records a successful clean Java 21 build (15 tests) but a local Trivy database
download timeout. This is not evidence that security findings have been fixed.
All new remote scan findings must be evaluated without ignoring High/Critical
findings or disabling failure behavior.

## Cost, rollback and next steps

GitHub-hosted runner minutes and seven-day artifacts can consume the private
repository allowance. No Azure, visibility, subscription or paid security-plan
changes. No secret, laboratory data or database backup is uploaded.

Rollback is a reviewed revert on `lahsen` and normal PR workflow, never a forced
push/reset or disabling branch protection. A successful CI run is not human
approval or proof of a production deployment. Keep incomplete Jira acceptance
scopes open, document concrete evidence and blockers, and hand off for review.
