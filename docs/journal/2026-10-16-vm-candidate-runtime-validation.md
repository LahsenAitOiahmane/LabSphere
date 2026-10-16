# VM candidate runtime validation

Date: 2026-10-16, Africa/Casablanca. Continuation of the readiness/delivery task.

## Scope and authority

Validate the approved Azure dev delivery implementation and review acceptance.
Do not merge PR2, update main, synchronize teammate branches, or enable automatic
delivery merely to produce a success claim. No new Azure resources or public ports.

## User-reported execution

The user ran `sudo /opt/labsphere-delivery/configure-token.sh` privately and
reported `CREDENTIAL_SAVED_PRIVATELY`. No credential value is recorded here.
Revocation of the earlier exposed credential remains unverified; the owner must
revoke it in GitHub. Never reuse it or paste the replacement into chat.

## Actual execution and purpose

- Read `AGENTS.md`, delivery controller/runbook/tests and existing readiness
  report/journal to preserve configuration and outstanding acceptance criteria.
- `git status --short`, `git log -3 --oneline`: clean working tree at start;
  current published candidate d646ef51951e622a276a5320de08a406bf00c1f8.
- `gh run list` / `gh run view`: inspect exact candidate push/PR CI; backend
  finalization still pending at the initial checkpoint, other three jobs passed.
- Authenticated fixed-controller preflight already returned
  `DELIVERY_WAITING_FOR_MAIN_CI 5e459f257985a88543af8b14ebc79b9b20ab8e4a`
  on the VM at 18:40:58 UTC, service success. Token was read only inside the
  controller, not displayed. Timer remains disabled/inactive. This verifies API
  read access, not an automatic deployment.
- Started root-owned isolated candidate image build/scan using the installed
  controller's `build_images` function over existing pinned-key SSH. Source is
  `/srv/labsphere/candidate-d646ef5`, derived from the committed 85c098e archive
  plus all eight committed changed paths through d646ef5. Delta archive SHA256:
  90471f5e3a42dfc41c633a4e0f52302ad75be58a67499075cf0bd3f0cbb3e0d6,
  matched on VM. No ignored files, secrets or credential mounts in build context.
  State is `/srv/labsphere/delivery-candidate-check`, separate from live poller
  state. Builds and High/Critical vulnerability scans must finish before runtime.

## Configuration and cost

No Azure VM/SKU/role/network changes. Existing VM/disks/IP billing continues;
source builds/scans consume CPU, network and retained disk cache. USD50 budget
alerts are not a cap. Automatic shutdown remains enabled at 23:00 Morocco time.

## Validation, problems and next steps

Hosted candidate d646ef5 CI is now complete: push38949065671 and
PR38949078473 both SUCCESS with all four required jobs successful. PR metadata
38949078599 passed. CodeQL38949078670 skipped, not a successful security check.
The added real issuer-discovery test fixes the changed-line coverage regression
without changing the80% threshold. This does not merge main.

Pending actual image scan/runtime/rollback results. Application
health, real OIDC user login and first accepted-main automatic delivery must not
be inferred from credential entry or successful source compilation.

## Rollback / cleanup

No main/teammate branch changes to undo. Timer is disabled. Retain reviewed source,
images and private evidence for inspection; do not globally prune Docker or touch
dependency volumes. Any started candidate must be managed only by its own Compose
project, with recovery and final state recorded below.

## Scanner capacity defect and correction — actually executed

The first full Maven Java21 candidate build succeeded, then Trivy failed before
scanning: compressed vulnerability DB download exceeded the scanner's128MiB
`/tmp` tmpfs. Diagnostic stderr reported `no space left on device`; persistent
disk still had116GiB free. No vulnerability verdict or runtime deployment occurred.

Changed only scanner resource bounds to1GiB tmpfs within2GiB memory (CPU1,
non-root, read-only, no socket/credentials unchanged). High/Critical and exit1
policy remain; no ignore-unfixed or vulnerability suppression. Retain private
per-image scan logs even on error instead of discarding diagnostics. Added a
test proving evidence preservation, pass-summary absence on failure, bounded
arguments and cleanup of only the controller's temporary tar, not cache data.

`py -3 -B -m unittest discover -s infra/delivery -p 'test_*.py'`:14 passed locally.
`git diff --check`: passed. Transferred controller/test to unique
`/tmp/labsphere-scanfix.uPCbkbDG` over pinned-key SCP. Controller SHA256
2a4c9b756b185a98ea56a722097f1bc32ffa623a3a2c58c5887d1eee6e76bbe2 matched
locally/on VM. Installed reviewed controller root0700 only after service readback
inactive. Linux suite14 passed. Timer not enabled. Candidate build/scan retry
uses unchanged d646ef5 source with this separately installed operator-controller
fix, not a claim the source SHA already contains the later controller patch.

The1GiB retry downloaded the main vulnerability DB but still failed the Java DB
download in temporary space. Corrected the approach using Trivy's documented
`TMPDIR` support: temporary downloads now use only the already-mounted private
persistent `/cache`, not a larger RAM filesystem. General `/tmp` stays128MiB;
scanner memory2GiB. No new host mount, permission, scan bypass or public access.
Official reference: https://trivy.dev/docs/latest/references/troubleshooting/.
Private scan logs enabled the second diagnosis. Tests now assert this exact
temporary-directory policy; no successful vulnerability verdict claimed yet.

## Actual vulnerability verdict and source fix

Persistent scratch worked: both scanner databases downloaded, Ubuntu22.04 and
the application JAR were analyzed. The first gateway image was correctly blocked
for one HIGH finding: CVE-2026-84782, libssl3 installed3.0.2-0ubuntu1.29,
fixed3.0.2-0ubuntu1.30. No suppression/unfixed-ignore option added, no runtime
started. Official Ubuntu USN-8847-1 confirms the package fix:
https://ubuntu.com/security/notices/USN-8847-1 ; package metadata:
https://packages.ubuntu.com/jammy-updates/libssl3 .

Changed the backend runtime Dockerfile to install only the affected library's
signed repository update and assert at least3.0.2-0ubuntu1.30. Pinned base remains,
apt lists removed only within the image build. No host OS package changes. The
resulting image must be rescanned; a patch command alone is not a passing verdict.
Live source image validation will use the newly committed fix, not falsely label
an operator source overlay as an untouched d646ef5 image.

## Patched exact source build/scans — passed

- Published ed88f973ffb187af47b8c2f17cc96a43131efce4 only to lahsen; main and
  teammate branches unchanged. `git archive` exported that exact commit; full tar
  SHA256 be9ed07227dbe92bfdc5aac4cb5c4ca252e87c24e757e0272e20125222aefd89
  matched after SCP, then the controller's safe extractor created root-only
  `/srv/labsphere/candidate-ed88f97`. No source overlay for these images.
- Actual Java21 Maven reactor build succeeded on the VM; all eight images
  (seven backends and frontend) then passed the full Trivy HIGH/CRITICAL gate.
  Immutable image IDs and private per-image logs/summaries retained under
  `/srv/labsphere/delivery-candidate-check/ed88f973ffb187af47b8c2f17cc96a43131efce4`.
  No scanner exclusion, suppression or reduced threshold was used.
- Hosted ed88f97 push38950624346 and PR38950631794 both SUCCESS/all four jobs.
  Metadata38950631837 passed; CodeQL38950631849 skipped, not a passing scan.
- Review also found subprocess timeouts would bypass the rollout recovery catch.
  Converted timeout/start failures into safe DeliveryError, with tests proving
  that real subprocess-timeout handling restores the previous manifest and keeps
  current state. Suite now16 tests, passing on Windows and actual VM Linux.
  Installed controller hash7f213f8e7fd6d412a3fcd630dff5e4c6ddd788761e6ad94d9d46e8b6589dd504
  matched locally/on VM. This later operator patch does not change built app images.
- User explicitly confirmed the exposed credential was revoked and a new one
  entered privately. This is user-reported revocation, not independent access to
  personal token settings; no credential values were retrieved or recorded.
- Started identical private runtime manifest using only the isolated manual
  `labsphere-validation` project/state, not the automatic main-only project.
  Actual HTTP/JSON/API protection and controlled unhealthy-candidate recovery are
  being verified before cleanup. No production or automatic-main proof implied.

## Real host HTTP check caught a networking defect

All8 validation containers became healthy internally, but the first host HTTP
request was refused. `docker ps`, `ss -ltn`, curl to127.0.0.1:8080/8088 and filtered
inspect showed configured HostConfig port bindings but null effective network
ports. VM Docker29.9.1; both the app web network and existing data network were
internal. Health status alone was therefore insufficient acceptance evidence.

Preserve the existing internal data network unchanged. Add ordinary app-owned
bridge networks: web for frontend, access for backends (also attached to data).
Both default host bindings and every explicit published port remain127.0.0.1.
No Azure NSG/firewall/public-port change. Access bridges permit outbound traffic;
do not claim an egress-deny policy. Updated runtime policy tests to require this
layout. Remove/recreate only the disposable validation project so its own web
network can change; no dependency volume/network/container deletion. Repeat
actual host HTTP/JSON/security/rollback checks after the correction.

## Final runtime/recovery results and activation

Actual corrected runtime check passed on the VM, not mocked tests:

| Component | Actual result |
| --- | --- |
| Seven backends | Each health/liveness/readiness route HTTP200, statusUP, no detail exposure |
| API protection | Each unauthenticated /api/v1/not-implemented returned401 |
| Structured logs |12 actual ECS JSON records per backend; service/timestamp/log/ecs fields validated |
| Runtime package | All seven report libssl3 3.0.2-0ubuntu1.30 |
| Frontend | HTTP200 on root; Docker health healthy |
| Runtime restrictions | All8 non-root, read-only, cap-dropALL; effective published bindings127.0.0.1 only |
| Recovery | Deliberately failing gateway health probe rejected; previous image-ID manifest restored |
| Post-recovery | All8 healthy; all HTTP/security/JSON checks repeated successfully |
| State/data safety | Previous current.json bytes preserved; four dependency container IDs unchanged |

The failing rollout used a clearly synthetic40-character-f fixture directory in
the isolated validation state, not a Git SHA offered to automatic delivery.
It changed only the test gateway health command to exit1; no bad application,
database migration, actual data or credential was introduced. The test exercised
the real Docker Compose failure/recovery path, not only a unit-test mock.

`docker compose --project-name labsphere-validation --file <retained compose.json>
down` removed only the8 disposable application containers and their app-owned
networks. No `-v`, global prune or dependency stop. Retained image IDs, build/scan
logs, manifests and runtime-validation.json permit recreation; no unique user
data was deleted. The automatic labsphere-app project was not seeded by this
manual candidate test. Source snapshot ed88f97 and later operator-controller
manifest/timeout fixes are distinguished; final controller hash
301352d0e2d34eaf4cb901ac06c32f9859a7f373fadeb876222407b8247b457a matched
locally and on VM.16 offline controller tests pass on Windows and Linux.

Re-read SCRUM-70 transitions, added acceptance evidence comment10057 and moved
it In Review -> Done via41, as explicitly requested for satisfied review AC.
No assignee/sprint change. Fresh Jira query confirms S0 now8/10 Done:
67/69/70/71/109/110/111/112;68 In Progress,113 To Do.74 remains In Review in
S1 (real user OIDC/JWT still needed).79 remains In Progress in S2 (first automatic
accepted-main path still unproven); no sprint closed.

Under the requested automatic-main deployment setup, after runtime/recovery and
the user's revocation confirmation, verified main still5e459f2 via `gh api`.
Ran `sudo systemctl enable --now labsphere-delivery.timer`, started one fixed
controller check and inspected is-enabled/is-active/list-timers/journal. Timer
is enabled/active; authenticated check19:01:59 UTC returns
`DELIVERY_WAITING_FOR_MAIN_CI 5e459f257985a88543af8b14ebc79b9b20ab8e4a`.
This is correct wait behavior, not a deployed application or completed79.

## Handoff / remaining work

Publish only these reviewed changes on lahsen, verify fresh required push/PR CI
on the final head using `gh run list` and `gh run view` before handoff; current
ed88f97 baseline has both successful runs referenced above. Local actionlint
(ShellCheck/Pyflakes disabled), redacted Gitleaks delivery scan and diff check pass.
No main merge or teammate branch synchronization. Owner reviews/accepts PR2
first; then observe actual main CI -> VM source build/scan/healthy run and record
that separate acceptance before completing79. Synchronize personal branches by
normal merge only after inspecting divergence/unpushed work. Do not reset/force.

Still outside this completion: SCRUM-68 native negative-event audit/merge-to-Done
policy, SCRUM-113 approved Terraform adoption without recreating resources,
real user OIDC proof74, application business features and public production
TLS/availability/recovery/observability. This validation is not a claim all S0 or
production work is complete. Confluence destination still needs confirmation.

Recovery: `sudo systemctl disable --now labsphere-delivery.timer` stops future
polls without deleting data; inspect any running service before stopping it.
Current validation images/evidence are retained; no broad cleanup. No new Azure
resource/SKU/role/public ingress or paid runner; temporary build/scan disk and
CPU/network use increased, while existing billing/auto-shutdown/budget caveats
remain. Scanner persistent scratch is private but not separately quota-limited.
