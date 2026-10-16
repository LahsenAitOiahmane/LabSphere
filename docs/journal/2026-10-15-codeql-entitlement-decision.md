# CodeQL availability and owner decision — SCRUM-73

Date: 2026-10-15, Africa/Casablanca. User asked to continue the foundation work;
next announced scope was the remaining security/CodeQL gap. This entry records
an availability audit and decision point, not a completed scanner implementation.

## Commands and purpose

- Read AGENTS.md, current CI/CodeQL workflows, strategy04, prior S0/security
  evidence and git status. Preserve earlier modified/untracked journals.
- Atlassian accessible-resources lookup and full SCRUM-73 read: verify the actual
  scanner acceptance requirement before changing anything. Story explicitly
  names CodeQL/Gitleaks/Trivy, is In Progress, owned by Lahsen, in future S1.
  It is not automatically part of S0 or satisfied by another tool's green check.
- gh repo view and read-only repository API: private personal repository
  LahsenAitOiahmane/LabSphere, owner type User, authenticated admin permission.
  security_and_analysis is null; that alone is not proof of a particular plan.
- gh api repos/LahsenAitOiahmane/LabSphere/code-scanning/default-setup and
  code-scanning/alerts?per_page=1: both return HTTP403, stating code scanning is
  not enabled. This is service availability/configuration evidence, not an
  exhaustive determination of subscriptions or billing.
- gh variable get ENABLE_CODEQL: variable not found. Existing job condition
  therefore skips analysis. A skipped CodeQL job is not a successful scan.
- gh run list: latest documentation head5eb24c4 has two CI runs in progress
  (38818223862/38818217916), CodeQL38818223833 skipped. No unobserved result is
  claimed; previous implementation a5427db's green evidence remains in71's journal.
- gh pr view2: open, auto-merge absent, head5eb24c4. Read-only main ref API:
  main remains5e459f257985a88543af8b14ebc79b9b20ab8e4a.
- Browsed primary GitHub Code Security/enablement documentation and official
  Semgrep CE language/quickstart documentation to assess an available route.

## Finding and alternatives requiring owner choice

GitHub currently documents code scanning for public repositories and eligible
organization-owned repositories with GitHub Code Security enabled. Its private
enablement guide states Free/Pro accounts can use code scanning only on public
repositories. The current private, personal ownership is not the documented
eligible private-organization setup. Do not blindly toggle ENABLE_CODEQL, use
CodeQL CLI as a licensing workaround, publish private code, transfer ownership
or enable a billed feature/trial to turn a skipped job green.

Two routes were presented, neither executed:

1. Keep the repository private; approve Semgrep Community Edition CI scanning
   with local/pinned rules and no scanner subscription or SaaS/source upload.
   This would need explicit acceptance alignment in SCRUM-73. CE's documented
   single-function analysis is narrower than full CodeQL-style analysis; do not
   describe the tools as equivalent or mark CodeQL passed. Existing Gitleaks,
   Trivy, SpotBugs and test gates would remain.
2. Pursue eligible organization ownership/plan and Code Security entitlement for
   actual CodeQL. This requires separate owner choices and potentially costs;
   it can also affect existing owner/branch rules and cannot be automatic.

No exact GitHub plan/price, invoice or trial eligibility was verified, and no
purchase recommendation or guarantee of a free paid-feature trial was made.

## Changes, validation and Jira

Added factual audit/decision comment10044 to SCRUM-73. Status, sprint, assignee
and acceptance text are unchanged; story remains In Progress, not Done.
Created this journal locally. No workflow, scanner rules, repository variables,
security setting, branch protection, permissions, ownership, visibility, billing,
source code or Azure configuration changed. No commit/push/new CI dispatch for
this audit; current CI runs were triggered by prior documentation commits.

## Cost, rollback and next steps

Read-only audit plus Jira comment; no subscription, trial or paid resource enabled.
Any future Semgrep CI still consumes normal GitHub Actions minutes/storage and is
not a promise of unlimited free runner use. No rollback is needed for runtime or
configuration. Preserve this audit and prior work; comment can be corrected if
new entitlement evidence is supplied.

Await owner choice before implementation or changing the named acceptance tool.
Do not weaken current gates, mark S0 complete, merge PR2 or start another task
as a substitute for resolving this decision.

## Primary references

- https://docs.github.com/en/code-security/concepts/code-scanning/code-scanning
- https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/private-repository-enablement
- https://docs.semgrep.dev/semgrep-ce-languages
- https://docs.semgrep.dev/getting-started/quickstart-ce
