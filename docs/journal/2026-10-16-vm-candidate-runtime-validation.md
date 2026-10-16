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
