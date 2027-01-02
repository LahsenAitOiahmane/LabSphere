# Dependency security patches after CI security gates failed on main

Date: 2027-01-02. Branch: `lahsen`.

## Reason

CI on main (run 53217002393, after PR #72) failed only on the security gates:
Frontend quality at `npm audit --audit-level=high` and Backend quality at both
Trivy High/Critical scans. All code tests and quality gates passed, and PR #72
touched no dependency files; December advisories had caught up with the pinned
versions.

## Change

- Frontend: `vite` 8.3.4 → 8.3.8 (GHSA-p4f5-76q4-ffq7 / CVE-2026-140097,
  fixed in 8.3.7), `vitest` and `@vitest/coverage-v8` 4.1.11 → 4.1.12
  (moderate `@vitest/mocker` advisories). Lockfile regenerated; rolldown moved
  with vite.
- Backend: Spring Boot parent 4.1.2 → 4.1.4. The `tomcat.version` pin
  (11.0.27) was removed because Boot 4.1.4 manages Tomcat 11.0.30.
  `jackson-bom.version` 3.1.7 → 3.1.10 and `jackson-2-bom.version` set to
  2.21.10, because even Boot 4.1.4's managed Jackson predates the December
  jackson-databind fixes. The `rabbit-amqp-client` pin (5.34.0) is unchanged.
- No Java or frontend source code, database migration or CI workflow changed.
  No gate was lowered and no test was skipped in CI configuration.

## Checked

- Frontend: `npm ci --ignore-scripts`, typecheck, lint, format check, unit
  tests with coverage and production build all pass locally. `npm audit`
  could not run in the authoring environment (registry audit endpoint blocked
  by local policy), so the CI audit step is the check of record.
- Backend: `./mvnw clean verify -DskipTests` succeeds for all eight modules
  (compile, format, Checkstyle, SpotBugs, packaging). Packaged JARs contain
  spring-boot 4.1.4, tomcat-embed-core 11.0.30 and jackson-databind/core
  3.1.10. Trivy was not run locally; the CI scans are the check of record.

## Not checked

Backend tests that open localhost HTTP servers fail in the authoring
environment with connection reset / read timed out, on the unmodified
Boot 4.1.2 baseline as well as after this bump, so they are an environment
limitation, not a regression from this change. The full backend test suite
and the image-level scans (frontend image, backend runtime base) still have
to pass in CI on this PR; those image scans never ran on main because the
jobs failed earlier.

## Follow-up after first PR CI (run 53291627590)

CI on PR #73 confirmed the dependency layer is fixed: backend build, tests,
JaCoCo and both Trivy dependency scans pass, as do Secret scan, Platform
safety and Jira linkage. Two next-layer gates remained red:

- Frontend `npm audit --audit-level=high`: remaining HIGHs were jsdom
  transitives, not vite. Lockfile-only refresh: `parse5` 8.0.1 → 8.1.1
  (GHSA-wp8c-jm64-5g84), `ws` 8.23.1 → 8.23.4 (four HIGH DoS advisories),
  `semver` refreshed in the same pass; `entities` moved with parse5.
  `package.json` unchanged. A full-lockfile OSV re-check shows no remaining
  HIGH/CRITICAL; two moderate `minimatch` advisories are fixed only in
  minimatch 11, outside eslint's `^10` range, so they stay until that major
  moves. Frontend typecheck, lint, format check, tests and build pass
  locally; the CI audit step remains the check of record. The frontend
  image scan still has not run (skipped after the audit failure), so its
  OS layer is unverified; the frontend Dockerfile was not changed — it
  already carries targeted apk minimums for its scan findings.
- Backend runtime OS scan ("Scan backend runtime OS packages"): the
  `eclipse-temurin:21-jre-jammy` digest pin dated from 2026-10-02. The pin
  is refreshed to the current 2026-12-16 build in both
  `backend/Dockerfile` and `infra/delivery/backend.Dockerfile` (identical
  patch, parity test updated), and the targeted apt `--only-upgrade` list
  now also covers `curl`, `libcurl4`, `openssl`, `dpkg`, `wget`, `tar` and
  `ca-certificates`, with fail-closed dpkg minimums for curl/libcurl4
  (7.81.0-1ubuntu1.33), dpkg (1.21.1ubuntu2.7), wget (1.21.2-2ubuntu1.6)
  and tar (1.34+dfsg-1ubuntu0.1.22.04.7). The exact Trivy list sits in the
  run's `backend-reports` artifact, which needs sign-in; the package list
  above comes from matching the pinned and current images' dpkg status
  against OSV's Ubuntu 22.04 data (curl HIGHs fixed in
  7.81.0-1ubuntu1.32/.33 are the clearest blockers). No blanket
  `apt-get upgrade`, no base-OS family change. CI rescan is the proof.

## Rollback

Revert the commit. Dependency versions return to the previous pins and the
security gates fail again; no data or schema is affected.
