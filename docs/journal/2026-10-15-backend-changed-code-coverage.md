# Backend changed-code coverage — SCRUM-71

Date: 2026-10-15, Africa/Casablanca. User asked to continue the developer-ready
foundation work. Scope is the remaining backend differential-coverage criterion,
not feature implementation, main merge, Azure deployment or frontend coverage.

## Initial evidence and plan

Read AGENTS.md, CI workflow, parent/module POMs, earlier CI journals and SCRUM-71.
The story requires >=80% coverage on new code; the current JaCoCo check is >=80%
per module and has a broad *Application bootstrap exclusion. Existing frontend
coverage is deliberately App-only and is not extended or claimed complete here.
Preserved the prior modified/untracked task journals. Working on lahsen/PR2.

Commands: git status, rg/Get-Content for source discovery, gh run list for latest
CI status; Atlassian accessible resources and getJiraIssue for the exact story.
Added an implementation-start comment without changing status, owner or sprint.

Plan: strict Git event baselines, PR head checkout, real JaCoCo XML mapping of
added/modified executable Java lines, >=80% changed-line gate, missing-report
failure, explicit pure-bootstrap exceptions, regression fixtures demonstrating
failure as well as success, and published CI evidence. Preserve all existing
required job names and quality/security thresholds. No extra service/account.

## Execution, validation and outcome

Implemented a standard-library Git/JaCoCo differential guard, its tests and the
build-config README policy/local runbook. Backend checkout now fetches full
history and builds the exact PR head rather than a synthetic merge; validates
event SHA identities and compares against a real merge base. Push/new-branch,
initial-main, merge-group and manual baselines are explicit, not silent skips.
Unknown/missing/rewritten comparisons fail; CI cannot override the baseline.

Threshold is fixed80% on added/replacement executable Java lines. Existing
per-module80%, quality/security jobs and their stable required names remain.
Reports/source mappings are required for all tracked production Java sources,
including unchanged sources. Invalid/incomplete counters, missing debug metadata,
symlink/path escapes and dirty/untracked Java fail. Zero changed executable lines
is explicitly null/not-applicable, not100%. Full clean verify precedes the guard;
local reports must be regenerated from the same checkout, not treated as signed
attestations. Repository-owned policy still requires owner review.

Replaced broad *Application exclusions with the seven exact existing bootstrap
classes. Exemption also requires their exact current pure bodies (whitespace
ignored). A modified bootstrap with logic needs its exclusion removed plus tests;
arbitrary new Application-named classes are measured. Java metadata has no
executable business lines; generated Java/frontend/resources are outside scope.
Added ignored machine JSON and7-day existing backend artifact retention.

Actual local commands/results:

- python -B -m unittest discover -s build-config -p test_*.py: final35 tests pass,
  no skips (28 differential-guard tests plus7 existing runtime-scan guard tests).
  Real disposable Git fixtures cover full PR merge-base vs advanced base branch,
  push/initial/new branch/merge-group/manual events, wrong SHA/checkout, rewritten
  history, changed/removed line numbering and a real CLI nonzero numeric failure.
  Synthetic report fixtures cover79% fail,80% pass, uncovered changed lines despite
  healthy historic coverage, missing/partial/invalid reports, changed bootstraps,
  new Application classes, metadata identities and unsafe paths.
- First test pass found a fixture issue: clearing every environment variable hid
  Git from Windows PATH in the CLI test. Preserve the host environment and disable
  only GITHUB_ACTIONS for that local fixture. No global PATH/settings were changed.
- Set process-local JAVA_HOME to bundled Temurin21.0.12.1 and executed
  .\\mvnw.cmd -B -ntp clean verify. All9 reactor projects succeeded,15 Java tests
  passed with zero failures/errors/skips; Spotless, Checkstyle, SpotBugs and
  existing JaCoCo gates passed. Build time5m23s. Only generated targets rebuilt.
- Ran the actual new guard with --base from git merge-base origin/main HEAD
  against these clean real reports:38 covered/42 changed executable lines,
  90.48%, pass. Source HEAD412dadd, baseline5e459f2; modified POM/helper/workflow
  were still local at this observation. This is foundation-code coverage, not
  whole-product functionality or frontend coverage.
- actionlint passed (ShellCheck/Pyflakes integrations explicitly disabled locally);
  git diff --check passed with existing CRLF-normalization warnings only.
- Source-only redacted Gitleaks initially flagged an ordinary diagnostic string
  beside a variable named key as generic-api-key. Renamed the mapping variable to
  source_path for clarity; scan passed afterward. No credential, scanner rule,
  exception, ignore or threshold was introduced to resolve it.
- Previous local-setup documentation commit412dadd finished both GitHub CI runs
  successfully38815998484/38815994412. These do not validate the new coverage gate.

Publish only the eight scoped implementation/docs paths on lahsen. Preserve prior
journal changes, keep PR2 open and record actual new CI results separately. Do not
equate a fixture/local build pass with a completed GitHub run or mark CodeQL green.

## Cost, rollback and next steps

## Publication and final CI evidence

Explicitly staged only the eight scoped files, committed a5427db30b9ccb6f724b32f1efc2e3cfcb5bbcae
and normally pushed origin lahsen. The server reported the existing owner's
allowed personal-branch update exception, not a CI/main bypass. Prior journal
changes remain untouched. PR2 remains open with auto-merge absent.

Both complete runs for this implementation passed all four required jobs:

- PR: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38817488163
- Push: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38817480983

Commands: gh run list/view and filtered completed logs, gh pr view and read-only
main ref API. Linux ran35 guard tests with no skips, Maven Java21 clean verify
and all existing quality/security checks passed. Runtime scan-coverage guard
confirmed7 executable archives. Fresh local-dependency startup and exact synthetic
row/credential persistence remained green in Platform safety.

The PR guard reported comparison=pr-merge-base, base5e459f257985a88543af8b14ebc79b9b20ab8e4a,
head a5427db30b9ccb6f724b32f1efc2e3cfcb5bbcae,38 covered/42 changed executable
lines,90.48%, status pass. Push comparison=push-before correctly reported0/0,
coverage_percent=null and no-changed-executable-lines: this implementation changed
build/policy files, not production Java. The complete PR still measures the new
foundation Java against main. Do not describe push's N/A as100% coverage.

Actual Jira updates: implementation-start10041, publication/local proof10042,
both-run final evidence10043. SCRUM-71 remains In Review for owner acceptance;
no status/assignee/sprint transition. Its original differential criterion is now
technically implemented, not waived or silently redefined as module coverage.

Main read back unchanged5e459f257985a88543af8b14ebc79b9b20ab8e4a. CodeQL skipped,
not passed; SCRUM-73/other security acceptance is separate. No feature, Azure,
production environment, collaborator branch or permission change occurred.
This evidence-only documentation follow-up triggers normal CI again; recorded
results above refer to the tested implementation SHA, not an unobserved rerun.

## Cost, rollback and next steps

No Azure changes or paid features enabled. Local builds use disk/CPU and existing
dependencies. CI may use additional hosted-runner minutes/artifact storage.
Rollback, if requested, is a normal reviewed revert on lahsen; never reset main
or weaken required checks. Keep Jira In Review pending owner acceptance.
Next platform work: close the separate security/CodeQL gap and Jira-GitHub
automation, then delivery/container pipeline acceptance. S0 is not closed here.

## References consulted

- https://www.jacoco.org/jacoco/trunk/doc/counters.html
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request
- https://vitest.dev/guide/coverage.html (context only; frontend scope unchanged)
