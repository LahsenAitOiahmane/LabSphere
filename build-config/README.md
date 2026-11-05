# Backend CI coverage guards

The required **Backend quality** job in `.github/workflows/ci.yml` runs Maven
`clean verify`, then checks dependency/runtime security and changed-code coverage.
These checks do not replace one another. An archive scan is not test coverage;
module-wide coverage is not proof that a PR's new logic is tested.

## SCRUM-71: changed executable Java lines

`verify_changed_coverage.py` uses only Python3.12+ standard-library modules and
Git. It consumes the actual `backend/*/target/site/jacoco/jacoco.xml` reports from
the same clean build/checkout. No SaaS token, third-party coverage uploader,
cloud credentials or paid feature is needed.

The fixed acceptance threshold is **80%**, computed as:

`covered changed executable Java lines / all changed executable Java lines`

The threshold is evaluated with integer arithmetic, before display rounding.
Exactly80% passes;79.99% fails. A changed line is covered when JaCoCo reports at
least one covered instruction on it. Partial instruction coverage therefore
counts as line coverage, consistent with JaCoCo; this is not a new-code branch,
mutation, integration, E2E or security-authorization completeness measure.

The existing JaCoCo >=80% line gate per non-bootstrap module is retained. A PR
with excellent historic coverage but an uncovered changed executable line can
still fail the differential gate. Frontend coverage now measures App.tsx,
HealthPage.tsx, health.ts, EquipmentSearch.tsx and equipment.ts (see
frontend/vite.config.ts); extend that inventory for new production UI code.
This backend story does not claim whole-frontend or
whole-product coverage.

### Source and report scope

- Inventory tracked `backend/<module>/src/main/java/**/*.java` at the checkout
  HEAD. Tests, Python/operator tooling, generated Java, resources, SQL, CSS and
  frontend TypeScript are outside this metric, not automatically tested by it.
- Require a valid module report and source mapping for **every** tracked normal
  production Java source, even if unchanged. Missing files, omitted debug/source
  metadata, invalid/duplicate/incomplete counters and path escapes fail closed.
- `package-info.java` and `module-info.java` are Java metadata, not executable
  business lines. Pure abstract interfaces can have a reported source identity
  with no executable lines; this is not treated as missing coverage.
- Only the seven current exact bootstrap paths/bodies are exempt: gateway,
  equipment, maintenance, calibration, stock, document and notification. Each
  body must match the existing package/imports/annotations and sole
  `SpringApplication.run(...)` main method, ignoring whitespace only.
- The Maven exclusion list contains these exact classes, not `*Application`.
  A future business class called `BusinessApplication` is measured normally.
  Adding real logic to an existing bootstrap removes its helper exemption;
  remove that exact Maven exclusion and add tests so it has a real report.
  Do not expand exclusions to satisfy the gate.
- Deleted lines/files add no new executable lines. Renames are intentionally
  treated as deletion+addition, so the destination is measured conservatively.
  Only added/replacement HEAD line numbers are intersected with executable
  JaCoCo records; changed imports/comments/whitespace alone do not add lines.
- With no changed executable lines, report `coverage_percent: null` and
  `no-changed-executable-lines`, not a fabricated100%. Reports/source mappings
  are still validated and all existing test/security gates still run.

### Immutable Git baselines

| Event             | Compared source                                                    |
| ----------------- | ------------------------------------------------------------------ |
| PR into main      | merge-base(event base SHA, event head SHA) → exact PR head         |
| Normal push       | event before SHA → event after SHA; ancestor relationship required |
| New human branch  | merge-base(origin/main, event head SHA) → event head               |
| Initial main push | empty tree → event head; measure all new source                    |
| Merge queue       | merge-base(group base SHA, group head SHA) → group head            |
| Manual workflow   | merge-base(origin/main, workflow SHA) → workflow SHA               |

Backend checkout fetches full history and explicitly checks out the PR head.
It does **not** combine line numbers from the PR diff with a synthetic merge's
potentially shifted source/report lines. Existing strict required checks still
require a current branch before merge; this head build does not replace future
post-merge integration/staging validation. Other existing jobs retain their own
checkout behavior. No `pull_request_target`, write token, stored checkout
credentials, branch changes or automatic main merge was added.

Missing/nonexistent commit SHAs, a different checkout head, unknown events,
rewritten push history and shallow/missing baselines fail. CI cannot override
the event baseline with a CLI flag. Local dirty/untracked production Java is
rejected, while unrelated task journals do not invalidate the measurement.
The workflow builds fresh reports before running the guard. A local report is
not cryptographic proof of its source revision: rebuild in the same checkout.
Owner review must protect workflow/POM/test/guard changes; a repository-owned
script is not a tamper-proof external policy engine.

### Running locally

From the repository root after committing production Java changes, with Java21:

```powershell
.\mvnw.cmd -B -ntp clean verify
$coverageBase = git merge-base origin/main HEAD
py -3 build-config/verify_changed_coverage.py --base $coverageBase
py -3 -B -m unittest discover -s build-config -p 'test_*.py'
```

On Linux/macOS use `bash ./mvnw` and `python3`. The local baseline argument must
be a full immutable commit SHA, not an arbitrary ref/option. Local use computes
its merge base with HEAD, matching PR semantics. No checkout/reset is performed.

Success/failure produces ignored `backend-changed-coverage.json`: exact base/head,
comparison kind, threshold, counts, applicability and per-file uncovered changed
line numbers. CI uploads it with backend reports for7 days, even on a numeric
coverage failure. Invalid/missing inputs fail before producing a new report;
do not mistake an older local JSON file for the failed command's result. The
console never prints source text, credentials or raw subprocess errors.

If it fails: inspect uncovered line numbers, add relevant behavioral tests and
rebuild; or fix a missing report/source mapping/baseline. Never lower the
threshold, skip tests, add broad exclusions or mark a skipped check passed.
Unit fixtures demonstrate both passing and nonzero-failing CLI cases, incorrect
baselines/checkouts, missing reports, source mapping and unsafe bootstrap edits.

## Packaged-runtime scan guard

`verify_runtime_scan.py backend-runtime-trivy.json` discovers executable Boot
JARs from the reactor POMs and requires Trivy to report real nested runtime
packages from every application archive. A green POM scan alone is insufficient.
Existing fixtures cover Trivy's grouped Java paths and missing-archive failures.

## References

- [JaCoCo counter semantics](https://www.jacoco.org/jacoco/trunk/doc/counters.html)
- [GitHub PR event/checkout behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request)
