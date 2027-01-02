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

## Rollback

Revert the commit. Dependency versions return to the previous pins and the
security gates fail again; no data or schema is affected.
