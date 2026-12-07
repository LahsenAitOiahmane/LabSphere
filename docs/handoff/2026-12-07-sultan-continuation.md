# Sultan continuation handoff — 7 December 2026

## Read this first

[Draft PR #67 — lahsen to main](https://github.com/LahsenAitOiahmane/LabSphere/pull/67).
The application checkpoint is commit `79e944f`; later documentation-only commits
record publication and handoff. This code is available on `origin/lahsen`.

This is an **unfinished, unvalidated development checkpoint on `lahsen`**, proposed to `main` as a draft PR. It is not an approved release. Lahsen explicitly prohibited running further builds, tests, scans or services on his PC because of insufficient memory. Sultan's PC is the reference environment for the next verification and fixes.

The accepted baseline was main `255605008334a1c98804b69b18214c3341f7e332`, with the same source tree as Sultan `8f964a4b0d83bc49d7aad82911f3c214be09bafe`. It was merged into lahsen without resetting anyone's branch. The earlier closed PR57's notification foundation was recovered selectively; its removal of PieceUsed deployment configuration was **not** imported.

Start with README, this handoff, the affected service code and `docs/reports/2026-12-07-jira-completion-plan.md`. The earlier review/report is a historical snapshot; this file states what the new checkpoint actually contains.

## Obtain this work safely

On Sultan's PC, preserve any uncommitted work, then:

```powershell
git fetch origin
git switch sultan
git merge origin/lahsen
```

Resolve normally if Sultan has additional work. Do not force-push, reset another developer's branch or merge the draft into main simply to obtain its code. Sultan pushes his follow-up to `sultan`, then requests Lahsen's review. Only Lahsen accepts the merge to main.

## Code already written, not final acceptance

| Area | Added source | Still needs proof |
| --- | --- | --- |
| Documents | Dedicated PostgreSQL migration, metadata/version store, opaque local object keys, MIME/signature/size checks, SHA-256, idempotent create, optimistic versions/archive, role/pole checks, audit, authenticated download | Compile/style/static analysis, 80% coverage, real multipart flow through gateway, persistence/restart/rollback, wrong-pole and tampered-file cases |
| Notifications | Recovered API/domain/persistence/mail foundation; explicit alert-event publishers for maintenance/calibration/stock; consumer with inbox deduplication and manual acknowledgement; quorum queue/retry/DLQ provisioning | Real broker routing and recovery, actual payload compatibility, poisoned messages, duplicate events, permissions and retry tests |
| Email | Existing delivery retries plus a weekly-digest queue/job; standard-library loopback-only SMTP capture/inbox | SMTP capture interaction, digest scope/deduplication/unsubscribe/retry tests, explicit weekly preference in frontend |
| Frontend | Authenticated Documents/Alerts workspaces; upload/version/archive/download, alert acknowledgement/preferences; old fixtures only in explicit demo mode | Typecheck/format/lint/tests, full FR/AR translations, keyboard/mobile/accessibility, user feedback, endpoint failures |
| Audit | Read-only APIs for each service; director/quality authorization; filters, snapshot-based pagination, frontend browse/details/CSV export | API tests across all six schemas, data permissions/privacy, empty/error states and full export test |
| Certificates | PDF upload/selection UI; document-to-equipment/pole lookup; backend verifies real bytes/hash and freezes document version/hash in a binding table; download uses bound version | Fresh migrations, real document-service integration, negative permissions, signature semantics and updated real E2E |
| Histories | Paginated frontend reads beyond the old100 rows and removal of the12-pole dashboard cap; refuses inconsistent pages instead of presenting them as exact totals | Multi-page API tests and datasets; maintain coherent snapshots, avoid excessive request concurrency |
| Startup | Adds document/notification processes, broker provisioning, persistent document directory and local SMTP sink; stop script checks repository ownership | Run and correct on Windows; support documented port overrides; verify process ownership and repeatable retained-data restart |
| Scanner | CI binary0.77.0 in four scans; matching config-test expectations; delivery image pinned to the registry digest | Rebuild and scan actual artifacts; inspect all High/Critical findings |

No new feature was marked Done because the final revision has not passed its acceptance suite. Existing baseline test results do not validate this patch.

## First work: make this checkpoint build and run

1. Use JDK21 and the repository's supported Node version/lockfile. Start Docker Desktop's Linux engine **on Sultan's PC only**.
2. Format the new code and fix actual compile/type/lint/SpotBugs failures. Some new files were intentionally left without running local formatters after Lahsen's instruction.
3. Run the targeted modules first, then the whole reactor. Keep the existing coverage and security gates.
4. Start the same local project name for all scripts. Check all six business services, gateway, frontend, four dependency containers and the SMTP capture.
5. Update OpenAPI, generated contract and examples before claiming the APIs stable. The current document service needs its OpenAPI file, notification's recovered contract lacks the new digest/audit routes, and the consolidated generator currently includes only four domain contracts.
6. Update the old calibration E2E: it submits a fabricated certificate ID. It must upload a real PDF linked to its actual equipment, then submit and download the bound immutable version.
7. Add focused tests for newly written publisher/consumer/digest/audit/certificate code. The recovered notification tests cover the older foundation, not those additions.

Commands below are **proposed for Sultan, not run on Lahsen's PC**:

```powershell
java -version
node --version

.\mvnw.cmd -B -ntp spotless:apply
.\mvnw.cmd -B -ntp -pl backend/document-service,backend/notification-service,backend/api-gateway,backend/calibration-service -am verify
.\mvnw.cmd -B -ntp clean verify

Set-Location frontend
npm.cmd ci --ignore-scripts
npm.cmd run format
npm.cmd run build
npm.cmd run lint
npm.cmd test -- --testTimeout=30000 --hookTimeout=30000
Set-Location ..

python -B -m unittest discover -s build-config -p "test_*.py"
python -B -m unittest discover -s infra/local -p "test_*.py"
python -B -m unittest discover -s infra/delivery -p "test_*.py"

powershell -ExecutionPolicy Bypass -File infra/local/start-all.ps1 -Project labsphere-local-uca -Build

$env:LABSPHERE_LOCAL_PROJECT = 'labsphere-local-uca'
$env:E2E_BROWSER_CHANNEL = 'msedge'
Set-Location frontend
npm.cmd run test:e2e:all
```

If Edge is unavailable, install/use the supported Playwright browser and adjust the channel using the existing E2E guide. Do not share generated private files, passwords or tokens.

After updating all service contracts and adding the two services to `docs/api/build_openapi.py`, regenerate and check it using the project's Python/PyYAML environment. Do not run `--check` against deliberately missing/stale generated contracts and call that a completed API delivery.

## Remaining application coding, in order

### 1. Finish this integration slice first

- Documents/Alerts: complete any missing contracts, tests, user messages, permissions and archive/version behavior. Files are local persistence behind a port; no live Azure Blob adapter is required for the current local target.
- Add the weekly-digest preference control and API client to the Alerts UI; the backend endpoint alone is insufficient.
- Align request limits across Vite/gateway/frontend Nginx/edge and the document service. File limit is10MiB; multipart needs headroom. The new gateway relays upload bytes directly.
- Verify all event field names against the existing producer outboxes and alert rules. Preserve the working PieceUsed flow, its secrets and broker permissions.
- Validate immutable certificate binding, signature verification and correct PDF download after a newer document version is uploaded. Decide how old development calibrations with fake document IDs should be displayed; never fabricate verified bindings.
- Fix any stale source comments/READMEs inherited from PR57, including comments that still say no consumer exists.

Jira:92,140,141,142,148,94,86,143,144,149,150.

### 2. Complete equipment status and exact metrics

- Feed maintenance critical breakdown/open/resolved facts into the authoritative calibration/status engine; define event ordering, deduplication and recovery. Critical breakdown must make the equipment red and resolving it must recompute all remaining reasons.
- Verify exact J-30/due/expired precedence across maintenance/calibration/nonconformities.
- Validate MTBF, MTTR and total costs against agreed CAC definitions and complete data, including no-failure/open-failure cases, dates, currency/rounding and stock-part cost if required.
- Remove remaining backend list/scan ceilings: stock expiry still queries the first1000 rows; scheduled scans must not permanently starve later records. Verify equivalent deadline batches.
- The new frontend all-pages helper deliberately rejects changing/inconsistent page metadata. Add stable snapshot/cursor support where needed and show partial/unavailable data honestly.

Jira:82,87,93,144,105.

### 3. Finish stock and administration

- FDS: associate a real versioned document with a chemical product and expose its metadata/download/pictograms through authorized APIs/UI.
- Inventories: counting/reconciliation/authorized adjustment and immutable closure; preserve the existing stock ledger/invariants.
- Purchase requests and part/equipment compatibility: confirm CAC's approval rules, implement API/UI/migrations/audit, and do not bypass MovementService for stock changes.
- Technician directory: select a readable, active, pole-authorized person rather than typing an identity UUID. Complete necessary user/reference administration without storing Keycloak passwords in PostgreSQL.
- Keep synthetic development identities separate from the final approved CAC identities.

Jira:106,146,147,145,125.

### 4. Finish imports and reports

- Equipment CSV/XLSX import: preview, validate columns/types/references, duplicate handling, per-row error report, transaction/idempotency policy, authorized commit and audit.
- True PDF and XLSX reports and complete printable life record. Existing CSV is useful but is not native XLSX/PDF.
- Repair-or-replace indicator with an explained CAC-approved formula and missing-data behavior.
- Complete French/Arabic/RTL translations for the new UI strings and test exported/printed content where required.

Jira:104,96,105; follow-up of108.

## Remaining technical delivery work

- Security: rerun Semgrep, secrets, dependency/image scans, ZAP baseline/API against an explicitly local authorized test instance, and fix real findings without suppressing the gates.
- Trivy update is **0.77.0**, not0.7.7. The action is still pinned to its existing reviewed commit; the scanner binary version is a distinct input.
- ELK log collection, priority SIEM detections and metrics/operational alerts remain implementations to do, not completed because design docs exist.
- Complete independent encrypted backup/restore of PostgreSQL, Keycloak/config and actual document objects; validate RPO/RTO in a separate local project.
- Run k6 against the documented local hardware and target50 concurrent users/p95<500ms, then analyze actual results.
- Validate reproducible image builds, scan coverage of every executable JAR, portable delivery/rollback and the intended main/admin protection policy. Azure is retired, so no live server or automatic Azure deployment is claimed.
- Kubernetes local manifests/demo and Terraform for a future cloud remain scope decisions under154. Do not spend time provisioning a paid cluster without an agreed requirement.
- Update final README/service docs/OpenAPI/C4/user guide and requirement-to-code-to-test matrix.

Jira:97,98,99,101,103,151,152,153,154,150,155.

## Trivy evidence and why the log is not green

The official release is [Trivy v0.77.0](https://github.com/aquasecurity/trivy/releases/tag/v0.77.0). CI was configured with0.76.0. All four scanner binary pins now use0.77.0.

The Docker Hub index digest was read over HTTPS, without running Docker:

```text
aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
```

The supplied log shows a completed frontend image scan followed by exit1; it prints a new-version notice but no vulnerability table because JSON output goes to an artifact. Inspect `frontend-image-security` / `frontend-image-trivy.json` on the actual failing run. The update notice alone is not proof of the cause; upgrading the scanner is not proof the image is safe. Preserve `exit-code: '1'`, High/Critical severity and `ignore-unfixed: false`.

## Evidence boundaries and acceptance

Before Lahsen prohibited local workloads, the unmodified accepted baseline passed existing four-business-service Maven verify and238 frontend tests (94.69% line coverage). An early document/notification/gateway compilation also passed, **before** many of the subsequent changes. None of those results validates this final checkpoint.

On this revision, only source inspection, Git whitespace/conflict review and public release/image metadata lookup were performed. No fresh full build, scan, database migration or complete E2E was run. Use the journal and Jira evidence to track actual results on Sultan's PC. Keep tickets In Progress until ready for real review; mark Done only after their complete criteria pass.
