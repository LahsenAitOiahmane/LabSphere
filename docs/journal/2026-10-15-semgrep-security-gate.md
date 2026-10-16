# Semgrep CE source-security gate — SCRUM-73

Started 2026-10-15, Africa/Casablanca. Owner approved Semgrep or SonarQube after
the documented CodeQL entitlement decision. Chose Semgrep CE for immediate PR
SAST without a persistent server/subscription. SonarQube server/dashboard remains
a separate future deployment decision; no claim about unverified edition limits.

## Initial commands, decisions and changes

- Read AGENTS.md, CI, Dependabot and security evidence; preserved prior journals.
- gh run list: both prior documentation-head5eb24c4 CI runs passed
  (38818223862/38818217916); CodeQL skipped, not a passing scan.
- Read SCRUM-73 and explicitly updated its scanner/acceptance choice under the
  user's authorization; retained initial criterion as history. No status,
  assignee or sprint change. Existing quality/security and owner-only controls stay.
- Consulted official Semgrep CLI/privacy/CE and Sonar server/database docs.
  Semgrep CE has narrower analysis than commercial cross-file engines. Use
  repository-authored rules, not mutable remote packs or unreviewed vendor rules.
- gh release metadata: Semgrep1.181.0 released2026-10-14. Docker buildx resolved
  semgrep/semgrep:1.181.0 to immutable index
  sha256:81474464c1f07483ba0682a44787fd93c91397419762a04abe2bafaae396304b,
  with linux/amd64 and linux/arm64 manifests. Started a local image pull only
  after checking desktop-linux's local npipe endpoint. No remote engine/VM use.
- Semgrep rules-repository metadata investigation found default branch develop
  and a separate rules license; no external rules were copied or activated.

## Implementation and validation

Added15 repository-authored blocking rules, inert Java/TSX safe/unsafe/malformed
fixtures, standard-library run_sast.py and13 offline policy tests. The helper
enumerates tracked backend Java (including tests) and frontend JS/TS/JSX/TSX,
rejecting silent untracked/invalid/missing/oversize inputs. It copies only selected
source and rules into a private temporary snapshot; filenames are flattened with
extensions/bytes preserved and findings mapped back to original paths/lines.
No Git metadata, credentials, dependency caches, .env or Docker socket mounts.

Pinned scanner runs without network, root or capabilities, read-only source/root
filesystem, bounded temporary memory/CPU/PIDs. Metrics/version checks and inline
suppressions disabled; no remote auto config or Pro token. Exact scanned-file
coverage, version, rule manifest, exit/result agreement and no engine/parse/skip
errors are required. Cleanup checks the unique container's ownership label before
removing it after a timeout; no global stop/prune or volume operation.

Only sanitized rule/path/line/priority metadata is saved, not raw snippets,
messages, metavariables or SARIF. All findings block regardless of a guessed CVSS
score: ERROR is rule priority, not proof every match is exploitable High/Critical.
Custom patterns are explicitly bounded, not exhaustive OWASP or CodeQL coverage.

Extended the existing required Secret scan job with actual positive/safe/parser
engine fixtures, source scan and7-day sanitized artifact. Kept all four required
job names and other gates; job timeout5→15min. Added exact PR-head checkout to
this job, matching source/metadata. CodeQL remains conditionally inactive with
an explanatory comment. Added policy/maintenance/Sonar-choice documentation.
Semgrep pin is maintained explicitly, not falsely claimed to be Dependabot-managed.

Actual local commands/results so far:

- python -B -m unittest discover -s build-config -p test_*.py:48 tests pass,
  zero skips (35 existing plus13 SAST policy tests). Includes source inventory,
  real hardlink/path checks, missing/error/partial/invalid reports, downgraded or
  suppressed findings, no sensitive fields in output and offline container flags.
- Direct source_inventory inspection selects47 files; this is input enumeration,
  not evidence the engine scanned them.
- Actionlint passed on CI/CodeQL workflows; ShellCheck/Pyflakes integrations were
  explicitly disabled locally. git diff --check passed with existing line-ending
  normalization warnings only. Redacted build-config Gitleaks scan found no leaks.
- Read official Semgrep release Dockerfile: it deliberately has no ENTRYPOINT,
  confirming the explicit semgrep scan command invocation. No external code copied.

The actual local scanner image pull is still in progress; hosted CI will also
run the engine. No real-engine/clean-source result is claimed yet. Publish only
scoped implementation/doc paths, including the prior related entitlement audit;
preserve unrelated prior journals. Record actual CI/engine outcomes separately.

## Real engine integration corrections and local evidence

Published initial implementation b34abb6 normally to lahsen. PR run38820573967
and push38820568945 failed at the real-engine fixture step; Gitleaks succeeded
and application SAST was correctly skipped, not counted passed. Jira publication
comment10045 distinguished unit checks from pending runtime proof. No bypass.

After the slow local cold image pull completed (CLI reports1.56GB cached image),
reproduced the initial failure only on inert fixtures: non-root Semgrep tried
creating its default /.semgrep log directory on the read-only filesystem, exited1
with no JSON. Directed only container HOME/log/settings to private /tmp storage.
Host HOME/settings untouched; network-none, read-only root and non-root retained.

Subsequent real tests exposed two fixture issues rather than an application
finding: the explanatory nosemgrep comment was parsed as an invalid rule ID
despite suppression being disabled, and a token-free malformed example could be
prefiltered without a parser diagnostic. Use actual rule IDs in suppression
fixtures, disable pattern optimizations and test a malformed candidate containing
a real rule token. Reported parser errors still fail. Semgrep is not a compiler;
the existing Maven/TypeScript builds remain mandatory for full syntax validation.
No error/result/coverage guard or rule priority was weakened to make this pass.

Actual Windows Docker Desktop Linux-engine commands after corrections:

- python -B build-config/run_sast.py test: SAST_ENGINE_TESTS_PASSED; all15 rule
  IDs detected on unsafe fixtures, safe fixtures clean, inline suppression ignored,
  malformed Java rejected. Fixtures were parsed, never compiled/executed.
- python -B build-config/run_sast.py scan: SAST_PASS,47 files scanned under the
 15-rule bounded project policy,0 findings. Sanitized ignored sast-report.json
  saved. This is not absence-of-vulnerability or full OWASP/CodeQL evidence.
- 13 SAST policy tests pass after corrections; actionlint and source-only redacted
  Gitleaks pass again. docker ps with the scanner ownership-label filter returned
  no containers: temporary scanner instances/snapshots removed, image cache retained.

Ready to publish this correction and obtain fresh hosted CI evidence. Initial
failed run history is preserved. Status remains In Progress pending evidence.

## Final hosted verification and Jira

Correction59efb18759c68a178f8dc97e91cdc66901b7befb passed both complete CI runs,
all four required jobs green:

- PR: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38821272192
- Push: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38821266131

Commands: gh run list/view, filtered completed job/run logs, gh pr view and
read-only main protection/ref APIs. Hosted Linux printed
SAST_ENGINE_TESTS_PASSED for all15 rule IDs, clean safe fixtures, ignored valid
suppression annotations and rejected malformed Java; then SAST_PASS for47 source
files with0 findings under this bounded rule pack. Sanitized artifact uploaded
with7-day retention. Linux also ran48 guard tests with no skips; clean Java21
Maven/quality/coverage and existing dependency/runtime scans passed, runtime guard
confirmed7 application archives. Frontend test/build/audit and dependency-stack
fresh startup/synthetic-row persistence remained green. No raw source report.

Full Windows policy suite rerun after corrections:48 pass, zero skips. Local
source scan occurred before the correction commit, so its ignored JSON records
source HEADb34abb6 with unchanged backend/frontend source; journal above records
the uncommitted runner fixes. Hosted results tie the complete committed runner
to59efb18. Do not confuse local JSON's source-head field with a signed attestation.

Jira: updated accepted scanner choice while preserving original criterion;
comments10045 (published/pending),10046 (failure/correction/local proof),10047
(both-run final proof). Discovered/read actual issue transitions, then used31
to move SCRUM-73 In Progress→In Review. Assignee and future S1 membership unchanged;
not Done and not silently inserted into S0.

Main read-back:5e459f257985a88543af8b14ebc79b9b20ab8e4a unchanged. Required checks
Backend quality/Frontend quality/Platform safety/Secret scan, strict=true,
admin enforcement=true, required peer approvals=0. No protection write. PR2 open,
auto-merge absent. CodeQL skipped, not counted passed; no Sonar rating/service.

Also updated strategy04 to distinguish active Semgrep enforcement from future
CodeQL/Sonar/full production gates. This final evidence-only documentation push
can trigger new CI runs; evidence above refers to the tested implementation SHA.
Only this journal and the related strategy change are staged; prior unrelated
dirty journals remain untouched.

## Costs, rollback and next steps

No scanner subscription, Sonar server, Azure change, purchase/trial, repository
visibility/ownership change or merge. Local image uses disk/RAM; CI uses normal
GitHub runner/artifact allowance and is not guaranteed unlimited free compute.
No live secrets/data or credentials are needed. Preserve required gate names;
rollback only through a reviewed normal revert, not a bypass or main rewrite.
Next: Jira-GitHub automation SCRUM-68, then remaining S0/delivery acceptance.
S0, production readiness, comprehensive security, Kubernetes and ELK are not
declared complete by this bounded source gate. No scanner containers remain;
shared cached image and ignored sanitized local report are intentionally retained.

## References

- https://docs.semgrep.dev/cli-reference
- https://docs.semgrep.dev/metrics
- https://docs.semgrep.dev/semgrep-ce-languages
- https://docs.sonarsource.com/sonarqube-community-build/server-installation/introduction
- https://docs.sonarsource.com/sonarqube-community-build/server-installation/from-docker-image/set-up-and-start-container
- https://github.com/semgrep/semgrep/releases/tag/v1.181.0
