# Jira execution evidence index — 2026-10-16

Audience: owner and developers. Africa/Casablanca date. This maps every current
Markdown task journal to a Jira work package, including guidance, failed attempts,
security response and verification. A journal's existence is NOT proof of execution
or Done: read its actual/user-reported/proposed sections and limitations. Mappings
may overlap when a task spans scopes; do not double-count them as feature delivery.

## Current facts and missing work

### Superseding checkpoint — 2026-10-17

PR22 merged; accepted main96f74ce deployed. Developer branches non-destructively
synchronized again (Anas merge5378590, exact main tree). Trusted IP HTTPS/HTTP308/
automatic renewal/private raw ports verified. SCRUM-120 tracks health UI/source
acceptance;99 In Progress for OIDC/DAST. Earlier TLS-pending text is historical.
See [current handoff checklist](2026-10-17-developer-handoff-checklist.md).

| Additional journal | Jira work package(s) |
| --- | --- |
| [Final edge CI/availability](../journal/2026-10-16-final-edge-ci-and-availability-check.md) | SCRUM-115, SCRUM-79 |
| [Post-start readiness](../journal/2026-10-17-post-start-public-readiness-check.md) | SCRUM-115, SCRUM-79 |
| [PR22 main deployment](../journal/2026-10-17-verify-pr22-main-deployment.md) | SCRUM-115, SCRUM-79 |
| [HTTPS/health handoff](../journal/2026-10-17-https-health-developer-handoff.md) | SCRUM-120, SCRUM-99, SCRUM-116 |
| [Post-PR23 final health/main verification](../journal/2026-10-17-post-pr23-health-handoff-verification.md) | SCRUM-120, SCRUM-79, SCRUM-116, SCRUM-121 |
| [README onboarding, branch/runtime inventory](../journal/2026-10-17-readme-onboarding-and-branch-inventory.md) | SCRUM-102, SCRUM-116 |

### Earlier 2026-10-16 checkpoint

- Accepted main eeaf5c6 has successful hosted CI and automatic exact-SHA VM delivery.
- All three developer branch trees now match accepted main. Anas retains its
  earlier1ce072d history through merge746ff35; no force/reset or lost commits.
- Public HTTP preview now forwards to the private frontend and JWT gateway.
  HTTPS/login remains SCRUM-99/80; no real user authentication is claimed.
- New bounded tasks115(public edge, pending owner PR),116(branch sync, Done),
  117(Confluence publication, Done),118(budget, To Do),119(SSH restriction, To Do).
- S0 still9/10 Done, Terraform113 pending. Live74/79 are Done by external acceptance;
  SPA OIDC80, business gateway76 and other feature stories remain unfinished.
- Nine old duplicate epics6–14 now explicitly point to active58–66; no deletion or
  invented completion. Generic SCRUM-4 flagged for clarification, not guessed.

## Technology reconciliation

| Work package | Actual technology / remaining boundary |
| --- | --- |
| 58 / 109 / 113 | Azure VM Ubuntu24.04/D4as_v4/Compose/persistent disk, not OCI; Terraform adoption still pending |
| 64 / 92 / 110 / 103 | Azure Blob/managed identity replaces MinIO; host smoke test done, document adapter and independent recovery not done |
| 68 | SCRUM issue keys, not CAC keys; verified PR-created rule, no blanket merge-to-Done claim |
| 70 / 71 / 73 | Java21/Boot4, Maven/Checkstyle/SpotBugs/JaCoCo; Semgrep CE/Gitleaks/Trivy/npm/Dependabot, CodeQL skipped |
| 75 / 78 / 95 | React19/TypeScript/TSX/Vite/CSS; Tailwind/React Router/Recharts/GSAP not installed |
| 76 | Boot gateway security skeleton; no Spring Cloud Gateway dependency or completed domain routing |
| 97 | ELK future work; collect Nginx, not an installed Traefik; existing JSON logs not SIEM |
| 99 / 115 | Host Nginx HTTP edge now; DNS/trusted HTTPS/OIDC hardening pending |
| 102 / 117 | Journal/runbooks and dated Confluence report exist; final feature/API/user documentation not complete |

Original Jira descriptions are preserved under a history heading. Future useful
tools remain planned rather than erased just because not yet installed.

## Every journal mapped to Jira

| Journal | Jira work package(s) |
| --- | --- |
| [2026-10-15-atlassian-status-reconciliation.md](../journal/2026-10-15-atlassian-status-reconciliation.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-15-azure-iac-backlog-recovery.md](../journal/2026-10-15-azure-iac-backlog-recovery.md) | [SCRUM-113](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-113) |
| [2026-10-15-azure-vm-creation.md](../journal/2026-10-15-azure-vm-creation.md) | [SCRUM-109](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-109) |
| [2026-10-15-backend-changed-code-coverage.md](../journal/2026-10-15-backend-changed-code-coverage.md) | [SCRUM-71](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-71) |
| [2026-10-15-blob-account-final-review.md](../journal/2026-10-15-blob-account-final-review.md) | [SCRUM-110](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-110), [SCRUM-92](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-92) |
| [2026-10-15-blob-account-review-corrections.md](../journal/2026-10-15-blob-account-review-corrections.md) | [SCRUM-110](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-110), [SCRUM-92](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-92) |
| [2026-10-15-blob-managed-identity-verification.md](../journal/2026-10-15-blob-managed-identity-verification.md) | [SCRUM-110](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-110), [SCRUM-92](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-92) |
| [2026-10-15-boot4-ci-and-jira-follow-through.md](../journal/2026-10-15-boot4-ci-and-jira-follow-through.md) | [SCRUM-70](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-70), [SCRUM-71](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-71) |
| [2026-10-15-boot4-dependency-security-remediation.md](../journal/2026-10-15-boot4-dependency-security-remediation.md) | [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-15-codeql-entitlement-decision.md](../journal/2026-10-15-codeql-entitlement-decision.md) | [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-15-developer-ready-platform-next-steps.md](../journal/2026-10-15-developer-ready-platform-next-steps.md) | [SCRUM-58](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-58), [SCRUM-102](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-102) |
| [2026-10-15-jira-scrum-72-visibility-investigation.md](../journal/2026-10-15-jira-scrum-72-visibility-investigation.md) | [SCRUM-113](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-113) |
| [2026-10-15-keycloak-admin-handover-verified.md](../journal/2026-10-15-keycloak-admin-handover-verified.md) | [SCRUM-111](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-111), [SCRUM-74](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-74) |
| [2026-10-15-keycloak-permanent-admin-guidance.md](../journal/2026-10-15-keycloak-permanent-admin-guidance.md) | [SCRUM-111](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-111), [SCRUM-74](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-74) |
| [2026-10-15-main-branch-protection-enforced.md](../journal/2026-10-15-main-branch-protection-enforced.md) | [SCRUM-67](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-67) |
| [2026-10-15-off-vm-backup-next-step.md](../journal/2026-10-15-off-vm-backup-next-step.md) | [SCRUM-103](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-103) |
| [2026-10-15-otp-verified-and-blob-setup-plan.md](../journal/2026-10-15-otp-verified-and-blob-setup-plan.md) | [SCRUM-110](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-110), [SCRUM-92](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-92) |
| [2026-10-15-owner-only-merge-box-diagnosis.md](../journal/2026-10-15-owner-only-merge-box-diagnosis.md) | [SCRUM-67](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-67) |
| [2026-10-15-owner-only-pr-acceptance.md](../journal/2026-10-15-owner-only-pr-acceptance.md) | [SCRUM-67](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-67) |
| [2026-10-15-persistent-storage-and-docker.md](../journal/2026-10-15-persistent-storage-and-docker.md) | [SCRUM-109](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-109) |
| [2026-10-15-portable-local-dependencies.md](../journal/2026-10-15-portable-local-dependencies.md) | [SCRUM-69](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-69) |
| [2026-10-15-post-reboot-and-dev-dependencies.md](../journal/2026-10-15-post-reboot-and-dev-dependencies.md) | [SCRUM-109](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-109) |
| [2026-10-15-postgres-backups-and-budget-alerts.md](../journal/2026-10-15-postgres-backups-and-budget-alerts.md) | [SCRUM-112](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-112), [SCRUM-118](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-118) |
| [2026-10-15-project-foundation-and-ci.md](../journal/2026-10-15-project-foundation-and-ci.md) | [SCRUM-71](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-71) |
| [2026-10-15-report-and-branch-ownership.md](../journal/2026-10-15-report-and-branch-ownership.md) | [SCRUM-67](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-67) |
| [2026-10-15-s0-current-status-check.md](../journal/2026-10-15-s0-current-status-check.md) | [SCRUM-58](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-58), [SCRUM-102](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-102) |
| [2026-10-15-s0-execution-and-completion-gates.md](../journal/2026-10-15-s0-execution-and-completion-gates.md) | [SCRUM-58](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-58), [SCRUM-102](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-102) |
| [2026-10-15-scoped-dependabot-branch-permissions.md](../journal/2026-10-15-scoped-dependabot-branch-permissions.md) | [SCRUM-67](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-67) |
| [2026-10-15-semgrep-security-gate.md](../journal/2026-10-15-semgrep-security-gate.md) | [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-15-spring-boot-4-migration.md](../journal/2026-10-15-spring-boot-4-migration.md) | [SCRUM-70](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-70), [SCRUM-71](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-71) |
| [2026-10-15-sprint-zero-order-and-readiness.md](../journal/2026-10-15-sprint-zero-order-and-readiness.md) | [SCRUM-58](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-58), [SCRUM-102](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-102) |
| [2026-10-16-confirm-owner-main-merge.md](../journal/2026-10-16-confirm-owner-main-merge.md) | [SCRUM-79](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-79), [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-16-confluence-browser-error-evidence.md](../journal/2026-10-16-confluence-browser-error-evidence.md) | [SCRUM-117](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-117) |
| [2026-10-16-confluence-readiness-publication-attempt.md](../journal/2026-10-16-confluence-readiness-publication-attempt.md) | [SCRUM-117](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-117) |
| [2026-10-16-confluence-report-destination-explained.md](../journal/2026-10-16-confluence-report-destination-explained.md) | [SCRUM-117](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-117) |
| [2026-10-16-delivery-credential-exposure-response.md](../journal/2026-10-16-delivery-credential-exposure-response.md) | [SCRUM-79](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-79), [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-16-developer-handoff-public-web-and-jira.md](../journal/2026-10-16-developer-handoff-public-web-and-jira.md) | [SCRUM-115](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-115), [SCRUM-116](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-116), [SCRUM-58](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-58) |
| [2026-10-16-fix-delivery-docker-state.md](../journal/2026-10-16-fix-delivery-docker-state.md) | [SCRUM-79](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-79), [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-16-github-atlassian-connection-verification.md](../journal/2026-10-16-github-atlassian-connection-verification.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-github-automation-preparation.md](../journal/2026-10-16-jira-github-automation-preparation.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-negative-smoke-fixture.md](../journal/2026-10-16-jira-negative-smoke-fixture.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-review-automation-live-smoke.md](../journal/2026-10-16-jira-review-automation-live-smoke.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-review-native-rule-run-confirmed.md](../journal/2026-10-16-jira-review-native-rule-run-confirmed.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-review-rule-configuration-confirmed.md](../journal/2026-10-16-jira-review-rule-configuration-confirmed.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-review-rule-draft-guidance.md](../journal/2026-10-16-jira-review-rule-draft-guidance.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-review-rule-draft-inspection.md](../journal/2026-10-16-jira-review-rule-draft-inspection.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-review-rule-enabled-report.md](../journal/2026-10-16-jira-review-rule-enabled-report.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-jira-review-smoke-fixture.md](../journal/2026-10-16-jira-review-smoke-fixture.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-labsphere-repository-link-confirmed.md](../journal/2026-10-16-labsphere-repository-link-confirmed.md) | [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) |
| [2026-10-16-post-merge-delivery-health-check.md](../journal/2026-10-16-post-merge-delivery-health-check.md) | [SCRUM-79](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-79), [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-16-post-pr20-main-deployment-check.md](../journal/2026-10-16-post-pr20-main-deployment-check.md) | [SCRUM-79](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-79), [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-16-publish-confluence-readiness-report.md](../journal/2026-10-16-publish-confluence-readiness-report.md) | [SCRUM-117](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-117) |
| [2026-10-16-readiness-review-and-azure-delivery.md](../journal/2026-10-16-readiness-review-and-azure-delivery.md) | [SCRUM-79](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-79), [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |
| [2026-10-16-vm-candidate-runtime-validation.md](../journal/2026-10-16-vm-candidate-runtime-validation.md) | [SCRUM-79](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-79), [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73) |

