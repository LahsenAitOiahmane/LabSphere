# GitHub Actions, code review and delivery

Owner-only acceptance clarification, 2026-10-15: the active branch-access policy
supersedes the earlier independent-peer approval proposal. Remaining workflow
inventory below is a strategy, not a claim that every workflow is implemented.

Active source-security choice: the owner approved offline Semgrep Community
Edition in the required CI/Secret scan job instead of the unavailable private
CodeQL entitlement. Gitleaks/Trivy/SpotBugs and coverage gates stay. The bounded
15-rule policy and tested scope are in
[source security](../../build-config/security/README.md). CodeQL remains optional
and inactive; no Sonar server/rating, complete OWASP coverage or production
security acceptance is claimed. SonarQube is a separate future quality-platform
option, not a service deployed by this decision.

## Branch and release policy

Long-lived branches are exactly `anas`, `lahsen`, `mohamed`, `sultan`, and `main`.

- Members push to their named branch, never directly to `main`.
- Work reaches `main` only through a PR. Update the personal branch from `main` and resolve conflicts there.
- `main` is releasable and updates staging. Production deploys only from a signed annotated semantic tag on a tested `main` commit.
- Hotfix: start locally from the production tag, push to the owner's branch, pass an expedited but complete PR, then issue a patch tag.
- Only Lahsen accepts/merges PRs, including his own; no teammate approval needed.
- Squash merge; title `type(scope): SCRUM-123 concise description`.

Protect `main`: PR required, four strict CI checks, resolved conversations,
admin enforcement, linear history, no force-push/deletion. Owner-only server-side
update restriction; zero mandatory peer approvals, mandatory code-owner review
off and last-push approval off. CODEOWNERS routes review to Lahsen. Because an
author cannot self-approve in GitHub, his explicit merge accepts his own PR.
No CI bypass or direct main push is authorized. Merge queue/production protections
remain future proposals, not an owner-approval workaround.

## Review protocol

Prefer PRs below about 400 changed logical lines. Include Jira key, purpose, screenshots/API examples, risk/rollback, tests, affected data/contracts, migration compatibility and security/privacy impact. Review correctness, authorization and pole scope, validation, transactions, concurrency/idempotency, compatibility, safe logs, failure handling, tests, accessibility and operations. No self-approval.

Here no self-approval means GitHub's separate review action is unavailable to a
PR author; it does not require another teammate to approve Lahsen's PR. Only
Lahsen can accept/merge any PR after its CI passes. Voluntary feedback is allowed.

## Workflow inventory

| Workflow | Trigger | Outcome |
|---|---|---|
| `pr-metadata.yml` | PR | title/Jira/template and changed-path checks |
| `ci-backend.yml` | PR/personal push | Maven, tests, Checkstyle, SpotBugs, JaCoCo |
| `ci-frontend.yml` | PR/personal push | install, typecheck, lint/format, tests and build |
| `contract-tests.yml` | PR | OpenAPI/AsyncAPI lint and breaking-change checks |
| `security-fast.yml` | PR | Gitleaks, Semgrep, CodeQL, dependency/license review |
| `iac.yml` | IaC/Helm change | fmt/validate/plan, tflint, Checkov, Helm/kube-linter |
| `images.yml` | merge to main | multi-arch build, tests, Trivy, SBOM, sign and GHCR |
| `deploy-staging.yml` | image success | exact digest, migration, smoke, integration, E2E and ZAP |
| `release.yml` | `v*` tag | confirm tag/main/evidence; publish release attestations |
| `deploy-production.yml` | approved release | promote, synthetic checks and app rollback |
| `scheduled-security.yml` | nightly/weekly | full code, dependency, image and IaC rescans |
| `backup-restore.yml` | monthly/manual | isolated restore and signed RPO/RTO report |

Use reusable Java workflows, cancel obsolete PR runs but never deployments, pin Actions by full SHA, minimize job permissions, cache safely and use cloud OIDC instead of static keys.

## Test strategy and gates

- Unit/slice: state machines, traffic-light boundaries, codes, calculations, security and RFC 7807.
- Integration: Testcontainers PostgreSQL/RabbitMQ/MinIO and Flyway empty/upgrade paths.
- Contract: OpenAPI and event compatibility. Frontend: Vitest/Testing Library and axe.
- Playwright: equipment/life record; failure/part/stock; calibration/NC; dashboard/export; role denial.
- k6: 50 concurrent users, p95 below 500 ms and no unexpected 5xx.
- Resilience/security: duplicate events, restarts, dependency outage, retry/DLQ, ZAP, IDOR, uploads and rate limits.

Blocking: all required tests; at least 80% changed-code coverage; Sonar new-code rating A and duplication below 3%; zero secret; no unaccepted exploitable Critical/High code/dependency/image issue; approved licenses; no unversioned breaking contract; no serious/critical accessibility issue; signed image, SBOM and provenance. Exceptions need owner, compensating control and expiry.

PR uses synthetic ephemeral dependencies. Staging is production-like and deploys from `main`. Production is protected and tag-only. Build once/promote digest. Release evidence records commit, digest, SBOM, scans, Flyway version, approvals and tests. Track lead time, deployment frequency, failure rate, recovery time, review age and flaky tests as team trends.

