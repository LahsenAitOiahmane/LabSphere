# Spring Boot 4 migration and vulnerability gate

Date: 2026-10-15, Africa/Casablanca.
Status at the original local hand-off: implemented; clean Java 21 build verified;
local vulnerability scan unavailable because its database download timed out.
Subsequent same-day GitHub validation and dependency patches are recorded in
[the follow-through journal](2026-10-15-boot4-ci-and-jira-follow-through.md) and
[the remediation journal](2026-10-15-boot4-dependency-security-remediation.md).
Those later runs verified both dependency scans; independent review and production
acceptance are still separate. Original local command results below are historical.

## Authorization and reason

User explicitly approved upgrading the backend to Spring Boot 4 while retaining
Java 21. The previous Boot3.5.16 baseline passed builds but its GitHub Trivy scan
failed, including Spring MVC6.2.19 findings with no newer 6.2 patch in Maven Central.
Do not weaken severity, disable a check, ignore unfixed findings, or use an
unapproved vulnerability exception to manufacture a passing pipeline.

## Research and commands

Read AGENTS.md and current source/tests/POM before editing, preserving all earlier
dirty-worktree changes. Read official Boot4 migration guide and Java requirements.
Verified release metadata in Maven Central: latest stable 4.x available is 4.1.1.
Read its managed BOM: Spring7.0.9, Tomcat11.0.24, Jackson3.1.5 (Jackson2 BOM2.21.5
available for legacy dependencies). Resolved actual test-class packages through
the official spring-projects/spring-boot v4.1.1 Git tree, not guessed imports.

Downloaded and verified Trivy0.76.0 Windows archive into ignored .tools; the release
asset SHA-256 is 7b4762a5a5326cb4b83dfd2bb5d9aaf15a1ed867c75cad7dd8b38840a28e7be6.
Downloaded and verified portable Temurin21.0.12.1+1 for actual Java21 verification;
SHA-256 from the official Adoptium API is
f9d6e191ab098c0d416e7d588a24420a8621cd2f4720dab2459b8b7b2d2d8b4e.
Verification precedes extraction/execution. No tool package or application
credential is committed and no global Java installation is changed.

## Changes

Parent Boot4.1.1, compiler release21 unchanged. Platform library now uses explicit
webmvc/security-oauth2-resource-server starters and matching webmvc/security test
starters. Moved AutoConfigureMockMvc import. All seven executable applications use
modular MVC test dependencies plus test-only resttestclient/restclient modules;
updated TestRestTemplate package and explicit AutoConfigureTestRestTemplate, as
Boot4 no longer creates that bean from SpringBootTest alone.

JWT signature/issuer/time/audience checks, five-role deny-by-default policy,
Actuator health restrictions, service boundaries and existing Docker Java21 image
remain intact. This migration does not implement CRUD/gateway routing or deploy
the application to Azure. Older strategy/journal versions remain historical.

Inspected configuration metadata in the resolved official Boot4 web-server JAR:
server.error.include-message and server.error.include-stacktrace have error-level
deprecations with spring.web.error replacements. Updated all seven YAML files to
spring.web.error.include-message/stacktrace=never, preserving error redaction.

## Validation

The first clean Maven verification compiled the security library on JDK25 with
release21, then correctly failed an old assertion: Spring Security7 now adds
FACTOR_BEARER to converted JWT authentication. Official Spring Security JWT
documentation confirms this is an authentication-factor marker, not a LabSphere
realm role. Updated exact authority assertions to retain that marker while still
rejecting unknown/malformed roles. Added two HTTP filter-chain regression tests:
a decoded bearer token without a known realm role gets403; a decoded token with
QUALITE gets200. These tests mock the decoder and do not prove real issuer/JWKS
validation, which remains a separate integration acceptance task.

Commands executed:

- .\\mvnw.cmd -B -ntp '-Daether.connector.requestTimeout=30000' spotless:apply:
  format the modular-test imports; successful.
- .\\mvnw.cmd -B -ntp '-Daether.connector.requestTimeout=30000' clean verify:
  remove stale Boot3 artifacts and execute all quality gates; failed on the
  authority expectation above, not a compilation failure.
- .\\mvnw.cmd -B -ntp spotless:apply verify: retry after fixing expectations;
  passed on installed JDK25.0.1 with compiler release21:9 reactor projects
  successful;15 tests across9 suites,0 failures/errors/skips; elapsed4m28s.
  Formatting/Checkstyle/SpotBugs/JaCoCo80% gates passed. Security library line
  coverage46/51 (90.20%); bootstrap-only application classes remain excluded.
- git diff --check: no whitespace errors (existing line-ending warnings only).
- Get-CimInstance / jcmd Thread.print: identify only this task's stalled network
  transfers/build threads, without interrupting unrelated IDE Java processes.
- curl.exe --fail --location --continue-at -: resume slow official HTTPS tool
  downloads. Earlier Invoke-WebRequest and bounded curl transfers stalled; only
  the exact task-owned download processes were stopped. No TLS bypass/cache wipe.

Final Java 21 clean verify completed successfully (exit 0, 4m33s). All 9 reactor
projects passed. Read the final Surefire XML: 15 tests across 9 suites, 0 failures,
0 errors, 0 skipped. Formatting, Checkstyle, SpotBugs and the 80% JaCoCo gate passed.
The final Java 21 security-library line coverage is 38/42 (90.48%); application
bootstrap classes alone remain excluded. All seven services passed the expanded
public health/readiness/liveness JSON and protected-API checks.

Inspected all seven repackaged application JARs using read-only ZIP streams:
Boot 4.1.1 and Spring Core 7.0.9 present; application class-file major version 65
(Java 21); no TestRestTemplate, Spring Boot test, JUnit or Mockito runtime JARs.
Final git diff --check passed (existing CRLF normalization warnings only).
A passing build alone is not a clean scan. No GitHub green run on the upgraded
source claimed without execution.

Trivy0.76.0 archive extraction completed; trivy --version confirms0.76.0.
Started an initial gateway-target scan using the default official mirrors, then
retried the complete backend scan against official GHCR repositories. Neither
completed a vulnerability assessment; an initial subset is not repository-wide
security evidence.

After that first build, strengthened all seven service smoke tests to assert
health/liveness/readiness200 with JSON status UP and no health components/details.
The final Java21 run covered these additional assertions and the renamed error
configuration successfully. Subsequent spotless:apply passed. Actionlint validation of ci.yml
passed (-shellcheck= -pyflakes=; not a ShellCheck claim). Gitleaks dir redacted
scan completed with0 leaks.

The default GCR transfer appeared to have a0-byte archive in live filesystem
metadata. Stopped only that task-owned Trivy process and retried the complete
backend scan directly against ghcr.io/aquasecurity/trivy-db:2 and
ghcr.io/aquasecurity/trivy-java-db:1, with unchanged severity/failure settings.
Later inspection found partial data in the earlier archive; live file-length
metadata was misleading, not proof of a blocked server. Windows process I/O
counters confirmed the retry was downloading. It eventually timed out after5m
at44.17MiB of128.14MiB, exit1, with context deadline exceeded while downloading
the vulnerability DB. It did NOT produce a vulnerability report or prove zero
findings. Java DB download/analysis had not started; its current official manifest
advertised983,567,002 bytes. No findings ignored and no gate disabled.

Exact scan command (local mirror override only, not a workflow change):

```powershell
.tools/trivy/trivy.exe fs --cache-dir .tools/trivy-cache `
  --db-repository ghcr.io/aquasecurity/trivy-db:2 `
  --java-db-repository ghcr.io/aquasecurity/trivy-java-db:1 `
  --scanners vuln --severity HIGH,CRITICAL --exit-code 1 `
  --ignore-unfixed=false --format json --output .tools/boot4-trivy.json backend
```

Portable JDK download was also slow. Resumed bounded HTTPS range transfers,
verified each range length and the whole official SHA-256 before extraction and
execution. After240-second range timeouts, downloaded only the missing tails with
a900-second ceiling, retaining completed bytes. An initial
PowerShell parallel-download invocation rejected an unsupported ErrorAction
parameter; corrected it before any ranges were appended, keeping the prefix.

Actual Java21 command: temporarily set JAVA_HOME to the verified ignored
.tools/temurin-21/jdk-21.0.12.1+1 directory within the command process, run
java -version (Temurin21.0.12.1+1 confirmed), then .\\mvnw.cmd -B -ntp clean verify.
Restore the previous process JAVA_HOME in finally. This does not change the user's
machine-wide Java configuration. Build log: .tools/boot4-java21-verify.log.

## Cost / rollback / next steps

Existing developer resources/downloads only. No Azure/resource/account/policy
changes by this migration. Any later private CI run may consume hosted minutes.
Rollback must be a reviewed scoped source change, not destructive reset of the
dirty worktree; returning to the vulnerable baseline is not a security fix.
Preserve previous user changes. Review migration and scan evidence, then obtain
required independent review and CI before merging protected main.
No commit, push, PR, merge, deployment or Jira Done transition performed for this
migration. The local vulnerability gate remains unverified because of the network
timeout; rerun it on a connection/CI runner that can fetch the complete databases.
Generated reports, portable tools and download chunks remain ignored in .tools;
temporary interrupted scanner downloads are disposable, not project data. No
material user data was deleted.

Sources:

- https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide
- https://docs.spring.io/spring-boot/system-requirements.html
- https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-starter-parent/maven-metadata.xml
- https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html
- https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse
