# ADR-003: Spring Boot 4 foundation, Java 21 retained

Date: 2026-10-15. Status: approved by user; implemented and build-verified on
Java 21. Security-scan acceptance remains open because the database download
timed out; no production-readiness or merge clearance is implied.

## Decision

Move the new backend foundation from Spring Boot 3.5.16 to Spring Boot 4.1.1, the
latest stable 4.x listed by Maven Central at implementation time. Keep compiler
release 21, Java 21 CI and Java 21 container runtime. Adapt modular starters/tests;
do not implement unrelated domain behavior during migration.

## Reason

The Boot 3.5 bootstrap build passed, but its dependency scan failed. Latest
Spring 6.2 available was 6.2.19, still flagged by the scan. The user explicitly
approved Boot 4 rather than accepting findings or disabling the gate. The project
has no implemented persistence/domain contracts to migrate yet, making this an
appropriate foundation-stage baseline change.

## Consequences and acceptance

Boot 4 uses Spring 7, Tomcat 11 and Jackson 3 and reorganizes starters/test packages.
Any future Spring Cloud dependencies must use a Boot 4-compatible release train;
the current gateway is only a secured skeleton, not Cloud Gateway routing.
Maintain all existing negative security/health tests, lint/static analysis and
coverage gates. Require clean package/test results on Java 21 and a clean
High/Critical dependency scan of resolved runtime artifacts. A version bump
alone is not evidence that all vulnerabilities are fixed.

Supersedes Boot 3.5 version recommendations in earlier strategy documents, which
remain historical. See the [migration journal](../journal/2026-10-15-spring-boot-4-migration.md)
for exact commands, results and any remaining blockers. No deployment or
production readiness is implied by this decision.
