# Project foundation and CI implementation

Date: 2026-10-15 (Africa/Casablanca). Status: foundation implemented; local and
GitHub build evidence recorded below. Security scan prevents acceptance/merge.

## Scope and boundaries

User redirected work from cloud operations to project setup and pipelines. No
further cloud mutations, provisioned resources, deployment or infrastructure
permission changes are part of this task. Existing branch lahsen and all previous
untracked operator files are preserved. No direct push to main, Git commit, PR or
repository settings mutation without additional authorization.

Read AGENTS.md, README, original requirement summary and strategy documents for
pages/microservices, backend, containers, delivery and frontend. Accepted Azure/Blob
ADR overrides OCI/MinIO text. Read frontend-design skill completely before UI
work. Intent: retain precise lab-register styling, not create a generic dashboard.

## Design plan and critique before implementation

Use the existing six-domain catalog, French strings outside components, navigation
left and operational work area right. Palette: canvas #F5F7F8, surface #FFFFFF,
ink #15252A, muted #607278, action #087F73, warning #B56A00. IBM Plex Sans 400/500/600,
32px page heading, 16px body, 72ch prose. Logical CSS properties, visible focus,
skip link, readable empty/nonconnected state and responsive two-column module
navigation on small screens. No invented equipment, counts, users or API success.
Review against brief: avoid gradient/KPI-card landing page, status is explicit
text plus symbol and colored rail. Keep a development shell until auth/API work.
Frontend skill influenced token reuse, typography, lab-specific hierarchy and
honest nonconnected state. No new branding imagery was needed.

## Commands and implementation

- git status/branch/remote and rg --files inspect existing work and branch policy.
- java -version: local Java 25.0.1, Node 22.18.0, npm 10.9.3; no global Maven.
- gh auth status and read-only repository/ruleset API: owner authenticated,
  repository private, no rulesets. No token value requested or persisted.
- npm view and official Maven metadata verify available release versions; official
  GitHub API resolves full Action SHAs and release artifact digests.
- New directory/file ACL Modify grant to existing CodexSandboxUsers group only
  where inherited Windows permissions prevented project-source generation. SSH key
  ACL and unrelated directories untouched.
- Maven 3.9.16 binary downloaded into ignored .tools, SHA-512 checked against Maven
  Central; wrapper generated with official plugin 3.3.4 only-script. Wrapper archive
  SHA-256 pinned. No Maven binary/JAR committed. Generation initially failed on
  .mvn/wrapper/root-file ACL; narrow target grants fixed it.
- Maven reactor: platform-security library, six domain-service skeletons, gateway
  skeleton. Spring Boot 3.5.16, compiler release 21, Actuator, stateless JWT roles,
  issuer/time/audience validation, hidden health details, tests. Domain boundaries
  reserve pure packages, not implemented business code. Gateway routes pending.
- Shared Maven gates: Enforcer, Spotless/google-java-format, Checkstyle, SpotBugs,
  JaCoCo 80% line coverage. Only bootstrap *Application classes excluded; do not
  apply exclusions to domain/security logic.
- Spotless first failed with formatter 1.28 under JDK25. Updated to 1.30, official
  compatibility floor reported by plugin; apply then passed every module.
- npm install with npm10 failed inside optional-peer resolver (edgesOut null).
  Scoped npm11.21.0 execution succeeded; no global npm installation. Avoided
  deprecated jest-dom 6.10 (used current 7.0.1 + explicit DOM peer), upgraded
  ESLint9 after deprecation notice to supported ESLint10 with compatible plugins.
- Frontend React19.3.1/Vite8.3.4/TS5.9.3; exact versions plus generated lockfile;
  formatter, lint, typecheck, Vitest and coverage, build, npm audit.
- Workflow ci.yml: named personal branches/main push, main PR, merge queue/manual;
  least permissions, pinned Actions, hosted ephemeral runners, reports, frontend
  audit, Trivy artifact scan, checksum-pinned Gitleaks history/checkout scans,
  Linux backup-safety tests/shell syntax/Compose validation. No cloud credentials.
- Optional CodeQL workflow guarded by ENABLE_CODEQL and private-repo entitlement;
  not represented as an active/required security gate. Dependabot weekly updates,
  PR template and bootstrap CODEOWNERS use verified repository-owner login only.
- Digest-pinned non-root backend/frontend Dockerfile sources; no image build,
  publication, signing, staging/production deployment claimed by their existence.
- README replaced its previous one-line placeholder with honest onboarding,
  architecture, branch/review/CI state, limitations and delivery order. Ignore
  generated artifacts/secrets and standardize LF source files.

## Validation and problems

Frontend initial typecheck, lint, two component tests, build and npm audit passed.
App component coverage 100% on its current small scope, not whole-product coverage.
Initial JS bundle 222.81 kB / 69.85 kB gzip. Font imports narrowed to Latin subsets
after first build. Final rerun with updated ESLint/lockfile is recorded below.

Final frontend rerun: npm ci --ignore-scripts from lockfile passed; typecheck,
ESLint10, format:check, both component tests, build and audit passed. No npm
vulnerabilities reported. Current App component remains 100% covered; this small
scope is not product-wide coverage. Latin font subsets reduced built CSS to
3.86 kB / 1.31 kB gzip; JS remains 222.81 kB / 69.85 kB gzip. Root-only Prettier
ignore did not apply to frontend working directory; added frontend/.prettierignore
to keep generated coverage/dist out of format checks, not out of source linting.

Opened http://127.0.0.1:5173 in the in-app browser for DOM/screenshot review. Narrow
panel correctly uses two-column navigation, readable content and explicit API
not-connected notice without horizontal miniature tables. No real users/data.
Preview is local-only, not an Azure deploy or production-ready screen.

Maven first verify stalled on a Byte Buddy artifact transfer. jcmd/thread/network
inspection identified the HTTPS read, not a test deadlock. Stopped only that
task's checked Java child process, downloaded exact artifact via HTTPS with
official SHA-512 validation into Maven's cache, retried with finite request timeout.
No global cache was deleted and no TLS validation disabled. Retry results follow.

That retry compiled/tested several modules, then failed due to CRLF introduced by
Spotless before Java LF attributes were added. Applied formatting again under
the final attributes. Full reactor verify then exited 0 under JDK25/release21:
13 tests across nine suites, zero failures/errors, Checkstyle/SpotBugs/coverage
gates passed. Security library line coverage observed 37 covered / 4 missed =
90.24%. Pure bootstrap main classes are the only coverage exclusions. JSON ECS
logs were observed during actual embedded-server health tests. Later hardened
absent-audience and malformed-realm handling with regression assertions; targeted
platform-security verify passed after those final changes: six library tests,
zero failures, line coverage 38 covered / 4 missed = 90.48%.

Actionlint and Gitleaks were run as recorded below. Local container builds remain
untested. Actual Java21/GitHub scan evidence is recorded in the following section.
No business data was used for project tests.

Actionlint1.7.12 passed both workflows (shellcheck/pyflakes integrations explicitly
disabled locally, not claimed as executed). Gitleaks8.30.1 Windows archive SHA-256
verified; git/history scan (five commits) and checkout directory scan passed with
redacted output. Added .gitleaks.toml extending default rules and excluding only
generated/vendor/cache directories. No broad secret-rule suppression. Python
compileall failed locally creating __pycache__ due Windows inherited ACL; read-only
AST validation then passed all three Python scripts. Linux CI safety tests are
the supported execution path for fcntl/operator code.

Docker CLI exists locally but Linux daemon pipe is unavailable. No local image
build/runtime/scan was executed and no daemon/global Docker setting was changed.

## Concurrent commit and real GitHub evidence

While this task was active, an external actor committed/pushed the partial
bootstrap state as 7f697b56ed703822a0e4b6cdd34d58be50173683 (13:04:52Z), branch lahsen.
Detected via changed Git status/log and preserved it. This assistant did not call
git add/commit/push or change branch. Subsequent fixes remain local modifications;
do not claim that the remote run validates uncommitted changes.

Read-only gh run list/view/log-failed found actual run 38739724441:
https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38739724441.
Frontend quality, Platform safety and Secret scan succeeded. Backend Maven step
succeeded on Temurin21.0.12; subsequent Trivy High/Critical artifact scan failed
on dependency findings including Tomcat, Spring MVC and Jackson. Security is
correctly blocking; no ignore-unfixed, continue-on-error, exception or allowlist
was added for these vulnerabilities. Dependency remediation remains required,
and no clean SCA result is claimed. CodeQL entitlement remains unverified.

Atlassian audit separately records sprint correction and issue statuses. Updated
SCRUM-71 and SCRUM-73 with actual failing CI evidence rather than leaving the
earlier no-run snapshot as the latest account. S0 is not closed.

## Cost, cleanup and next steps

Local downloads and ignored caches consume developer disk only; no Azure mutation.
GitHub private hosted-runner minutes/artifacts can consume account allowance once
workflows are pushed/enabled. No new paid license/service purchased.
Local preview tab was closed and only its verified Vite process (PID31876) stopped
after visual inspection. Preserve user work and ignored dependency caches.
No source rollback/deletion or branch/history rewrite performed.

Final actionlint and git diff --check passed (line-ending normalization warnings
only). Final Gitleaks checkout scan again found no leaks. Python AST check passed
all three scripts. Docker daemon was not started or modified. Pending security
findings and private CodeQL entitlement are acceptance blockers, not hidden skips.

Next: finish local checks, independent review and authorized PR; real GitHub CI;
main protection; verified teammate CODEOWNERS; Jira automation; OIDC/gateway and
equipment vertical slice. Cloud recovery/ELK/Kubernetes stay separately tracked.
