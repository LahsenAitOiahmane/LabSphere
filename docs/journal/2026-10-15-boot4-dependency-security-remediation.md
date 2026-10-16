# Boot 4 dependency remediation and runtime scan coverage

Date: 2026-10-15 (Africa/Casablanca). Status: patched dependencies and runtime
coverage verified locally and in GitHub; independent review pending.

## Trigger and evidence

The user authorized proceeding with the migration's real GitHub checks and Jira
updates. CI PR run38751691398 on8ea2676 completed the Java21 Maven gate but failed
Trivy:3 Critical Tomcat findings and5 High Jackson findings. This is an actual
vulnerability result, unlike the earlier local database timeout. Keep the PR draft
and affected Jira stories open until the repaired head is verified.

Commands: `gh run view ... --json ...` for actual job/step states;
`gh run view 38751691398 --log-failed` for findings, saved under ignored .tools.
Read official Tomcat security notes, Jackson3.1 release notes, Maven Central
metadata and BOM properties; retain Java21 and the approved Boot4.1.1 parent.

| Dependency | Boot baseline | Selected compatible patch | Findings in failed scan |
|---|---|---|---|
| Tomcat embed family | 11.0.24 | 11.0.27 | CVE-2026-65182,65905,68525 |
| Jackson3 BOM family | 3.1.5 | 3.1.7 | Core89407/89425; Databind68497/91776/91777 (2026 CVEs) |

Use the parent properties tomcat.version and jackson-bom.version so related modules
stay aligned. These are temporary same-line security overrides, not vulnerability
exceptions. Remove only after a newer Boot BOM supplies equivalent or newer safe
versions and repeat verification. No severity ignore, ignore-unfixed change,
continue-on-error or broad version-range bypass.

## Scan coverage issue

The existing action was labelled runtime-JAR scanning but the completed report
contains8 POM targets and no JAR targets. Official Trivy language coverage explains
archive analysis is enabled for rootfs/image targets, not the default fs target.
Keep POM dependency analysis and add actual rootfs archive analysis with separate
reports; verify every executable application JAR appears with packages in the
runtime report, failing closed on missing coverage. Do not merely rename the step
or claim source dependency analysis proves the shipped archive contents.

## Validation and Jira

Implemented parent patch properties and two independent fail-on-High/Critical
scans: fs for POMs and rootfs for packaged JARs, with JSON/all-package reports.
Runtime analysis also runs after a POM finding if the build succeeded, to retain
complete diagnostic evidence without changing the failed job result. The runtime
coverage guard derives executable artifacts from the reactor's Boot plugin POMs;
missing JAR targets or empty package inventories fail the backend job.

`python -B -m unittest discover -s build-config -p 'test_*.py'`:5 tests passed
(complete report, missing app, POM-only report, empty inventory, real reactor
discovery of7 apps excluding the shared library). Actionlint and git diff --check
passed. Full clean Maven verification is running on the verified portable Java21.

The first GitHub runs also warned that upload-artifact v4 targets Node20. Read
the official current release and action manifest: v7.0.2 uses node24, same existing
name/path/retention inputs. Upgraded both upload steps to its verified commit
cf430e030ddbb5b0abf93d22962f4752f3646cd9, keeping SHA pinning and7-day retention.
No token scopes or repository security entitlements changed.

Patched clean Java21 verify passed (exit0,4m37s): all9 reactor projects,
15 Java tests, no failures/errors/skips, all Maven quality gates. ZIP-inspected all
7 executable JARs: tomcat-embed-core11.0.27 and Jackson core/databind3.1.7 present.
Commit6225db7f8038059e0af3c25799880fa952ba9d97 pushed normally to lahsen.

PR run https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38753552000:
Maven, POM vulnerability scan and runtime archive vulnerability scan passed.
Frontend/Platform/Secret jobs passed. The backend job nevertheless failed its new
coverage guard, correctly blocking merge: guard assumed per-JAR Result.Target,
but actual Trivy0.76 JSON aggregates under Target=Java and records archive paths
in Packages[].FilePath. This was a guard implementation error, not permission to
skip the guard. Downloaded backend-reports using gh run download into ignored
.tools/ci-6225db7; reports contain0 High/Critical findings (not a claim about lower
severities),8 POM results with283 package records,1 Java result with393 records.
Record counts are not deduplicated component counts.

Fixed guard to require each expected outer application JAR as a whole path
component immediately under target in per-package FilePath, while retaining
Type=jar and nonempty inventory checks. Expanded to7 regression tests; all passed.
Replayed the corrected guard against the ACTUAL downloaded runtime report:
Verified runtime dependency scan coverage for7 executable JARs. No coverage check
or scan disabled. Rerun full CI on the corrected guard before ready-for-review.

Jira SCRUM-71/73 comments10022/10023 record the first failed scan and remediation.
The failed scan is recorded as failed, not superseded retroactively.
No Done transition, production deployment or main write is authorized by a pass.

Final code verification: corrected guard commit3abc93e passed PR run38754767281
and push run38754754774, all4 required jobs. Downloaded final backend-reports:
POM and runtime reports each0 High/Critical findings; all7 archives verified by
their package file paths. The three patched dependency versions each appear7
times in the runtime inventory, once per application. No vulnerable patch was
merely hidden by a changed scanner target. Actual final Surefire reports contain
15 Java tests across9 suites, no failures/errors/skips. PR2 is ready for independent
review; SCRUM-71 In Review and SCRUM-73 still In Progress (CodeQL not active).

## Cost / rollback / cleanup

Existing local tooling and GitHub runner/artifact allowance only; no Azure changes.
Additional runtime scan downloads the Java index DB on the hosted runner, not the
development VM. Reports must retain7 days and contain dependency metadata only.
Use reviewed source reverts if necessary, retaining protected main and the
failing vulnerability gates. Do not return to known vulnerable pins as a fix.

Sources:

- https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38751691398
- https://tomcat.apache.org/security-11.html
- https://github.com/FasterXML/jackson/wiki/Jackson-Release-3.1
- https://repo.maven.apache.org/maven2/org/apache/tomcat/embed/tomcat-embed-core/maven-metadata.xml
- https://repo.maven.apache.org/maven2/tools/jackson/jackson-bom/maven-metadata.xml
- https://trivy.dev/docs/v0.75/guide/coverage/language/java/
- https://github.com/actions/upload-artifact/releases/tag/v7.0.2
