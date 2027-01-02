# ADR-003: Spring Boot 4 foundation, Java 21 retained

Date: 2026-10-15. Status: approved by user; implemented and verified on Java 21
locally and in GitHub CI, including POM and packaged-JAR vulnerability gates.
Independent PR review is pending; no production-readiness or merge approval is
implied. See the follow-through and remediation journals for exact run evidence.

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

The first remote Boot 4 scan still found vulnerable managed patches. Temporarily
override Tomcat to 11.0.27 and the Jackson 3.1 BOM to 3.1.7, keeping related modules
aligned. See the [remediation journal](../journal/2026-10-15-boot4-dependency-security-remediation.md)
for actual findings, compatible patch research and both POM/runtime scan evidence.
Remove these overrides only when Boot's BOM supplies equivalent or newer safe
versions and the build and scans are verified again.

Update 2027-01-02: Boot 4.1.3 manages Jackson 3.1.8 and the RabbitMQ client 5.37.1,
so those two overrides are removed. Boot still manages Tomcat 11.0.27, so only the
Tomcat override remains, now at 11.0.29. See the
[CI vulnerability journal](../journal/2027-01-02-corriger-vulnerabilites-ci.md).

Supersedes Boot 3.5 version recommendations in earlier strategy documents, which
remain historical. See the [migration journal](../journal/2026-10-15-spring-boot-4-migration.md)
for exact commands, results and any remaining blockers. No deployment or
production readiness is implied by this decision.
