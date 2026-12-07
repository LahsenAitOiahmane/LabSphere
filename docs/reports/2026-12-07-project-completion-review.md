# LabSphere completion review

> Later checkpoint on 7 December: PR #66 is now merged and PR #57 is closed unmerged. The proposed PR sequence/ownership below describes the earlier review snapshot. Use [the reconciled Jira completion plan](2026-12-07-jira-completion-plan.md) for current scope, ownership, statuses and next steps.

Reviewed on 7 December 2026, Africa/Casablanca.

## Scope and baseline

Lahsen reported the Azure trial has ended and Sultan will run the project on his PC. Local development and acceptance are the current target. The reviewed remote main is `bc41dd338ca379554aed6776b36c985e06d1dd48`, merged through PR #64 on 12 November. The local working branch is older, so this review used separate detached worktrees.

The requirements baseline is `docs/RESUME_CAHIER_DES_CHARGES.md`, the data/UML document, and the strategy documents. Some describe earlier choices such as OCI, Spring Boot 3.5, MinIO and CodeQL. Current source and accepted decisions take precedence when describing what has been implemented. The remaining scope should be checked with the teacher against the agreed Must requirements.

## Pull requests

There are 18 open PRs, including two feature PRs and 16 Dependabot PRs.

| PR | Reviewed head | What it actually adds | Recommendation |
| --- | --- | --- | --- |
| [#66, Sultan](https://github.com/LahsenAitOiahmane/LabSphere/pull/66) | `8f964a4b0d83bc49d7aad82911f3c214be09bafe` | French/Arabic UI and RTL, E2E runners, CAPA scenario, dashboard CSV, user/install/API/C4 documentation, local startup improvements, and frontend dependency/runtime fixes | Suitable to integrate after the owner reviews the results below. GitHub reports it mergeable and its latest exact-head CI succeeded. It remains open. |
| [#57, Anas](https://github.com/LahsenAitOiahmane/LabSphere/pull/57) | `61d6dd29cbf09d22d0412eba89542cc0c140d10a` | Notification domain, persistence, API, mail delivery foundation, gateway upload relay and deployment changes | Request corrections before treating it as the completed Documents + Notifications delivery. Document implementation is absent and the delivery change removes existing RabbitMQ wiring. Its last recorded CI failed to start due to billing. |

The two feature heads can be combined by Git without textual conflicts, as checked with `git merge-tree --write-tree`. That does not prove their combined runtime behavior. Merge after review and run the final integrated suite.

## Findings that affect completion

### 1. PR #57 does not contain the document implementation described in its body

At the reviewed head, `backend/document-service` contains its application bootstrap, package declarations, configuration and one application test. It has no document controller, persistence adapter, migration, OpenAPI document or storage adapter. There is no document-service delta against main. The PR documentation describes a `V1__documents.sql` migration and upload/hash/version tests that are absent.

Ask Anas to locate and push those implementation files, or correct the PR to describe only the implemented notification scope. Opening gateway paths to a bootstrap service does not make uploads work.

### 2. PR #57 removes existing maintenance-to-stock delivery configuration

The diff of `infra/delivery/delivery.py` removes `PIECE_USED_ENABLED`, `SERVICE_SECRETS`, the call to `configure_piece_used`, and that function. This would remove the enable flag, broker endpoint and per-service broker secrets from the VM-generated application manifest. Preserve that behavior while adding the new services.

The active target is local development, and the reviewed Sultan starter still enables the existing part-use flow. Keep the shared deployment source correct for later reuse.

### 3. Notification intake exists, but event transport is unfinished

`AlertIntake.receive` has inbox and deduplication logic. Its README explicitly leaves the RabbitMQ consumer to a later task. Add producer outbox publishers for the relevant events, durable queues, consumer permissions, retries and dead-letter handling. Test a real low-stock event and a maintenance deadline through to an alert.

Email is disabled by default. Test it with a local SMTP catcher and generated recipients before configuring any real mail delivery. A delivery retry can repeat an email if SMTP succeeds before a database transaction fails, so describe its at-least-once behavior accurately.

### 4. Documents and Alerts screens are still demonstrations

Both main and PR #66 import `mockDocuments` and `mockNotifications` in `frontend/src/DocumentsPage.tsx`. Documents need upload/version/archive/download actions and scope checks backed by the service. Alerts need real listing, filters, acknowledgement, preferences and delivery state. Refresh must preserve server changes.

### 5. Certificate tests do not prove document attachment

`frontend/e2e/calibration.mjs` submits `certificateDocumentId: 1`. The backend accepts the identifier through its current domain transition without fetching a document. The test verifies the calibration workflow and decision, but leaves actual PDF upload, ownership/version checks, hash verification and download to be implemented and tested.

### 6. Dashboard and life-record totals have explicit limits

`dashboardApi.ts` reads up to 100 entries per source and 12 poles. `lifeRecord.ts` also reads up to 100 entries per source. They expose truncation, which is useful feedback, but final historical totals and complete exports need pagination or scoped aggregation APIs. Test a dataset larger than those limits.

### 7. The authoritative traffic light still lacks maintenance facts

`calibration/domain/TrafficLight.java` computes calibration and non-conformity reasons. Its comments explicitly defer maintenance/stock inputs until event consumption. Complete the agreed critical-breakdown-to-red rule, recovery when the breakdown is resolved, and precedence tests. This is separate from an alert displaying a red severity.

## Functional completion matrix

| Area | Current evidence | Work to finish and acceptance |
| --- | --- | --- |
| Equipment register | CRUD/search/archive, pole access, references and QR UI | Validate import from the CAC Excel/CSV files if retained in scope, including preview/errors/duplicates. Confirm complete reference-data and user assignment workflows. |
| Equipment life record | Equipment, maintenance, calibration and NC chronology, cost, MTTR/MTBF, QR | Include real documents and stock costs as required. Handle complete histories and verify metric definitions with the CAC. Complete the planned repair/replace indicator if retained. |
| Maintenance | Plans, providers, intervention lifecycle, independent validation, parts and outbox | Finish the alert path, usable technician selection, preventive-work scheduling requirements, and integration into equipment status. |
| Calibration and quality | Plans, standards, measures, decisions/signature, NC and CAPA; PR #66 adds E2E coverage | Link real certificate documents, test the complete traffic-light policy and evidence retention. Validate domain calculations and signature expectations with the teacher/CAC. |
| Stock | Products, chemical metadata, lots, receipts, consumption, FEFO, adjustments, expiry and PieceUsed intake | Deliver threshold/expiry alerts and FDS attachments. Confirm purchase-request and inventory workflows from the requirements. |
| Documents | Bootstrap on main and in PR #57 | Implement the service and contract, schema, local persistent storage, permissions, validation, SHA-256, immutable versions, downloads and archival. |
| Notifications | Bootstrap on main; real foundation in PR #57 | Integrate event delivery, real frontend, acknowledgement, preferences and local test email. |
| Dashboard/reporting | Live data from current APIs; PR #66 adds CSV export | Remove incomplete totals, add required filters and complete PDF/XLSX reports if the original format requirement remains. CSV opens in Excel but does not implement XLSX or PDF generation. |
| Identity/administration | Keycloak, five roles, pole scopes, session and menu handling | Exercise every role against the real APIs, including direct unauthorized requests. Complete needed user/reference administration, audit read/search/export and real CAC identity mapping for final use. |
| Local development | Docker dependencies, five Java processes and Vite | Add notification and document processes when implemented, storage and test SMTP dependencies, health checks and versioned configuration. Test clean start and restart with retained data. |
| Observability/operations | Structured logs and health infrastructure exist | Add the agreed central logs, metrics and alerts. Verify local backups and restores. Reconcile the original ELK/SIEM requirements with the final scope and workstation capacity. |
| Delivery and security | CI workflows and owner-controlled merges exist | Validate the final integrated revision, remaining scans, performance and recovery. Choose a new deployment target later if required for submission. |

## Ordered completion plan

### Phase 1 — Integrate the reviewed local baseline

1. Lahsen reviews and merges PR #66.
2. Sultan brings accepted main into his working branch with a normal merge that preserves his work.
3. Run the existing local startup with `-Build`, the test suites and all eight E2E journeys on Sultan's machine. Record the exact revision and failures.
4. Correct Anas's PR scope, recover or implement the missing Documents code, preserve PieceUsed configuration, and rerun its checks.

Acceptance means a fresh clone can start the current implemented product locally, and the exact accepted source passes the relevant checks.

### Phase 2 — Finish Documents and Alerts together

1. Define the real document contract and a persistent local storage adapter. A local filesystem implementation behind the storage interface or a local blob emulator can support development after the Azure trial. Keep the adapter replaceable.
2. Add migration, API, integrity/version checks and persistence tests. Recover the claimed missing work first to avoid rebuilding unpublished implementation.
3. Integrate notification-service into local startup, migrations and gateway.
4. Add publishers/consumer for low stock and maintenance deadlines first, then calibration, NC and expiry events.
5. Replace both frontend mocks with real service calls.
6. Attach an uploaded certificate to an actual calibration and expose it in the life record.

Acceptance means a controlled repair consumes stock once, produces an alert, and retains a downloadable certificate/document version with the expected access scope.

### Phase 3 — Complete the original business requirements

Finish audit browsing/export, full history and KPI calculations, complete traffic-light precedence, required report formats and import flows. Review administration and the inventory/purchase/repair-or-replace requirements with the teacher so the final checklist names each promised deliverable. Label any accepted deferral explicitly.

### Phase 4 — Final local acceptance and submission

- Run all eight existing E2E journeys, then add document upload/download/version/archive, real alert delivery, certificate attachment and audit journeys.
- Test the five roles, pole isolation, concurrency, duplicate events, service restart, expired login, invalid uploads and partial failures.
- Run load checks against a documented local hardware baseline and verify the agreed response-time targets.
- Back up generated test data and restore it into a separate local project. Keep test credentials private.
- Review dependency, image, source and secret scans and record results for the final revision.
- Update the user/install/API/C4 guides, include all implemented services, correct stale OCI/Azure/live-host claims, and prepare the demo and final report.
- If Kubernetes, Terraform or ELK/SIEM remain graded deliverables, implement and demonstrate them locally or on the eventual accepted host. These are documented strategies until executable evidence exists.

## Suggested ownership

These are proposed assignments for Lahsen to confirm with the team.

| Person | Focus |
| --- | --- |
| Anas | Correct PR #57, recover/complete Documents, notification transport and backend contracts. |
| Mohamed | Real Documents/Alerts screens, certificate workflow, exports and UI integration using the accepted contracts. |
| Sultan | Local reference environment, PR #66 integration, E2E acceptance, Arabic/RTL and demo documentation. |
| Lahsen | Review/merge sequence, requirement acceptance with the teacher, cross-service integration, audit and security/operations evidence. |

## Dependabot PRs

There are 16 update PRs: #8, #10, #11, #12, #14, #26, #35, #36, #38, #40, #41, #42, #60, #62, #63 and #65. Review them after integrating feature work, in small groups with fresh tests. Runtime major changes such as Java 26, Node 25/26 or embedded PostgreSQL 18 require explicit compatibility decisions against Java 21 and PostgreSQL 16. A new version alone does not establish compatibility.

PR #66 already adjusts the frontend lockfile and runtime image. Re-evaluate overlapping bot changes against accepted main before merging. No update PR was merged during this review.

## Verification and limitations

- GitHub confirms PR #66 exact-head push and PR CI passed, plus Jira linkage. Its documented eight E2E journeys were run by Sultan; this review inspected their scripts and evidence.
- A new local frontend build, lint and formatting run passed on PR #66. All 238 frontend tests passed across 33 files, with 94.69% line coverage.
- Local Python suites passed for build-config (64), local infrastructure (30 with four skips), delivery (32), edge (12) and identity (23). Docker Desktop's Linux engine is unavailable on this workstation, so this review did not start the complete Docker/Java stack or rerun real browser business journeys.
- A Windows environment issue affected Git fixture tests: an incomplete inherited `GIT_CONFIG_*` configuration. The rerun removes only those variables in the local test process. The API generator required PyYAML, installed into an ignored tool directory, after which the consolidated contract check passed.
- Anas's Java verification succeeded on JDK 21 for platform-security, gateway and notification. All 41 tests passed, plus formatting, Checkstyle, SpotBugs and JaCoCo. The notification tests used disposable embedded PostgreSQL 16. These passing tests do not cover the missing document implementation or a real RabbitMQ notification consumer.
- Main admin enforcement is still off from the billing-pause exception. Restore the intended administrator/check policy when the team confirms Actions availability. The November temporary Azure deployment expired on 1 December. The Azure service is retired according to Lahsen, and no cloud actions were performed.

Completion should be judged from this checklist and demonstrated acceptance, rather than a percentage inferred from PR counts or green checks.

## Messages Lahsen can send

To Sultan:

> I reviewed PR #66 and reran its 238 frontend tests, build, lint and formatting successfully. After I accept the PR, please run the accepted main locally with a fresh build and all eight E2E journeys, using the same local project name for startup and tests. We will use your PC as the reference demonstration environment. Keep Documents and Alerts marked as pending until the real services are integrated.

To Anas:

> PR #57's notification and gateway modules build and pass their tests. I found that document-service still contains only its bootstrap files, despite the upload/version/storage features in the description. Please push the actual document implementation or correct the scope. Also preserve configure_piece_used and its credentials/enabling logic in infra/delivery/delivery.py. We now need a local document-storage option, notification startup on the PC, and a RabbitMQ consumer connected to AlertIntake. Please provide the actual OpenAPI contracts and an end-to-end proof for both services.

To Mohamed:

> The next frontend priority is connecting Documents and Alerts to the real backend contracts. Add document upload/version/download/archive, alert acknowledgement and preferences, and real certificate attachment from calibration. The current screens use mock data. Coordinate the contracts with Anas before replacing them and retain role/pole authorization and French/Arabic behavior.
