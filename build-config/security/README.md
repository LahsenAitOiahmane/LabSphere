# Source security: Semgrep Community Edition

Owner decision2026-10-15: use Semgrep CE for immediate private-repository SAST.
On2026-11-04 the owner requested removal of the inactive conditional CodeQL
workflow. It was gated off, not incompatible with Java/TypeScript. Historical
skipped runs are never counted as security success. Semgrep remains the active
SAST gate and is not presented as an equivalent engine. No entitlement or paid
GitHub feature is enabled by this cleanup.

## Why Semgrep now, and where SonarQube fits

This gate needs no scanner subscription, scanner token, SaaS enrollment or source
upload. It runs inside the existing CI runner and local Docker Linux engines.
SonarQube Community Build is another option for a centralized quality dashboard,
but needs a managed server/database, administration, authentication, connectivity,
backups and capacity. None of that is provisioned on the Azure VM here. We do not
assume any unverified edition/PR capability or silently change a paid plan.
Sonar ratings/duplication analysis remain future quality-platform work; current
changed-code coverage continues through the existing JaCoCo differential gate.

## What is enforced

The existing required **Secret scan** job now contains Gitleaks **and** Semgrep.
Its check name stays unchanged, so the active four-check main policy blocks a
failed SAST step without another branch-policy change. Timeout is15 minutes.
Backend quality still runs SpotBugs, JaCoCo and dependency/runtime Trivy; frontend
quality still runs its tests/build/audit. No control is replaced with a skip.

Scanner: Semgrep CE1.181.0, pinned by immutable Docker index digest in run_sast.py.
The official image supports linux/amd64 and linux/arm64; actual tested OS/runtime
results are recorded in the task journal, not inferred from manifest availability.
The gate runs OSS-only mode. No mutable remote rules/auto config or Pro token.

rules.json is a repository-authored, deliberately bounded15-rule policy:

| Language | Blocking patterns |
|---|---|
| Java | direct Runtime.exec, ProcessBuilder construction, named weak digests/ciphers, obsolete TLS names, explicitly unsafe XML parser features, native readObject/readUnshared, SQL concatenation at execution sinks |
| JavaScript/TypeScript/JSX/TSX | eval, Function constructors, raw DOM HTML sinks, React dangerouslySetInnerHTML, document.write, disabled TLS certificate verification, literal cleartext WebSockets |

Every finding blocks, not just findings labeled with a guessed CVSS score.
ERROR is our rule priority, **not** a claim that every match is an exploitable
High/Critical vulnerability. These rules deliberately require review of certain
dangerous primitives even with constant/trusted input. They are not an exhaustive
OWASP pack: not every cipher spelling, process alias, injection, SSRF, path traversal,
framework authorization error or cross-file flow is covered. CE's analysis is
narrower than commercial cross-file engines. Zero findings is not a security
certificate; integration/auth/upload tests, review, DAST and wider rules remain.

## Scope, isolation and failure behavior

- Enumerate tracked backend Java under backend/*/src/*/java and frontend/src
  .js/.jsx/.ts/.tsx files, including tests. New untracked source requires staging;
  it is never silently counted clean. Local working changes are scanned as they
  exist and labeled modified in the report. CI checks out the exact PR head.
- Generated outputs, dependencies, operator Python/shell, SQL/resources, ignored
  secrets, Git metadata and inert build-config fixtures are outside this source
  metric. No broad claim that these are secured by this SAST pack.
- Reject symlinks/junctions/hardlinks, missing/empty/binary/non-UTF8 or >1MiB source.
  Reject remote Docker contexts and DOCKER_HOST overrides. A forwarded local
  socket is still the Docker administrator's trust boundary, not a sandbox proof.
- Copy **only** selected source and rules into a private temporary input snapshot.
  Flatten filenames while preserving extensions and bytes, then map findings
  back to original paths/line numbers. This avoids path-based ignores and keeps
  .git, .env, scanner credentials and Docker sockets out of the container.
  CE single-file rules do not depend on project-relative imports; this is not
  suitable for future cross-file analysis without redesign.
- Pull the pinned image separately, without a source mount; run it with no
  network and pull=never. Non-root65532, read-only source/root filesystem, no
  capabilities/new privileges, bounded memory/CPU/PIDs and private temporary space.
  Metrics/version checks and inline nosemgrep suppressions are disabled.
  Container home/log/settings use only its temporary storage; the host's home or
  logging configuration is never modified. Pattern optimizations are disabled.
- Require the exact scanner version, all15 configured blocking rules, no reported
  parse/timeout/config errors, no skipped rules, and an exact match between
  expected files and scanned files. Empty/partial/malformed results fail, not pass.
  Every rule is exercised by real positive fixtures before each CI source scan;
  safe fixtures must stay clean and malformed Java must fail.
  Semgrep is not a compiler and can prefilter code that cannot match a rule;
  Maven/TypeScript compilation remains mandatory for complete syntax validation.
- No application code is compiled/executed by this scanner. Intentional bad-code
  fixtures are inert under build-config, never loaded by Maven/Vite/browser.
- Temporary containers are removed; exceptional cleanup checks the unique run
  label before removing only that container. No global stop/prune or volume delete.
  Temporary snapshots are disposed; the shared image cache is retained.

## Local commands and reports

With Python3.12+, Git, a local Linux Docker engine, from repository root:

```powershell
py -3 -B -m unittest discover -s build-config -p 'test_*.py'
py -3 -B build-config/run_sast.py test
py -3 -B build-config/run_sast.py scan
```

Linux/macOS: python3 instead of py -3. The helper never starts/reconfigures Docker,
changes its global context, logs into Semgrep or runs application code. First
image pull is bounded at15 minutes; scans at5 minutes each. Errors fail closed.
Missing images are downloaded; allow sufficient local disk and registry access.

Only sanitized sast-report.json is saved/uploaded7 days: actual commit, dirty flag,
scanner/digest, rule hash/count, scanned paths, finding IDs/path/line/priority.
No raw messages, snippets, metavariables or source-bearing SARIF are published.
The source itself is necessarily available to the authorized runner/Docker admin;
this is not isolation from a compromised host, engine image or workflow.
Source hashes/rules are not an external tamper-proof policy: owner review still
must protect this script, rules, tests, workflows and exclusions.

On an invalid input/error, no new report is guaranteed; do not mistake an old
local JSON for success. On a finding, fix the code or obtain a reviewed rule/design
change with regression tests; no inline suppression or continue-on-error bypass.
For engine failures inspect diagnostics privately on inert fixtures first, not by
dumping raw real-source findings into chat/CI. Do not disable strict/full-file checks.

## Maintenance and cost

No new Azure service or scanner subscription. Local image/scan uses disk/RAM;
private GitHub Actions minutes/artifact storage use normal allowances and can
cost money. No paid runner limits were enabled and no exact invoice queried.
Dependabot remains configured for Maven/npm/Actions/application Docker proposals;
it does not parse the Python Semgrep pin. Owner must review scanner releases and
update VERSION/IMAGE together, run all fixtures/tests and observe real CI before
accepting a pin/rule change. Do this at least weekly and promptly for relevant
security advisories. A digest pin is not signature verification or a clean image
vulnerability scan; image-release SBOM/signing remain separate delivery work.

## Sources

- [Semgrep CLI options and exit behavior](https://docs.semgrep.dev/cli-reference)
- [Semgrep CE scope](https://docs.semgrep.dev/semgrep-ce-languages)
- [Metrics controls](https://docs.semgrep.dev/metrics)
- [Sonar server prerequisites](https://docs.sonarsource.com/sonarqube-community-build/server-installation/introduction)
