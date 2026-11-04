# SSH restored; automatic delivery scan blocker identified

Date: 2026-11-04 (Africa/Casablanca).

## Request / supplied evidence

User supplied three Azure screenshots after SSH connection failures. Screenshot
shows vm-labsphere-dev-01 Running, Ubuntu24.04, Standard_D4as_v4, East US zone1,
public IP172.208.106.244. NSG nsg-labsphere-dev, associated with one NIC and zero
subnets, shows SSH TCP22 Allow priority1030 SourceAny, web80/HTTPS443 Allow, and a
successful rule-update toast. These are screenshot observations, not independently
queried Azure management-plane state. Resource list is not an effective-rule dump.

Scope remains diagnosis. No permission inferred for guest/container patching,
redeployment, restarting, changing NSGs, editing pipelines, or merging PRs.

## Actual execution / command purposes

- Read AGENTS.md and Azure Compute skill, VM troubleshooting workflow, symptom
  router and SSH reference. Retained read-only policy. A local instruction-file
  read was unexpectedly delayed and resumed through the returned tool sessions;
  it did not issue any remote mutation.
- Retried SSH with existing Downloads PEM path, BatchMode, IdentitiesOnly,
  StrictHostKeyChecking, ConnectTimeout8; no secret/key contents read or printed.
  **SSH and sudo read-only diagnostics now succeed.** The previous timeout is
  superseded by this result. Screenshot update and restored access are correlated;
  exact prior SSH root cause not proven.
- `sudo systemctl show labsphere-delivery.service -p ActiveState -p SubState
  -p Result`: success/inactive/dead between scheduled oneshot executions, which
  is not proof that the timer is stopped.
- `sudo systemctl list-timers labsphere-delivery.timer --no-pager`: scheduled
  active timer; observed next poll19:56:58UTC and previous19:54:45UTC.
- `sudo journalctl -u labsphere-delivery.service -n 20 --no-pager`: repeated
  `DELIVERY_BACKOFF 7c39e0c212e646298ccd9515d06535decaa32188`.
- `sudo sed -n '1p' /srv/labsphere/delivery/current.json`: recorded live release
  remains `cc76e438b37ce2076899ba3b142b8fe2db8dfc64`, previous7232386; safe image
  IDs read, no credentials. Target main7c39e0c has not been recorded deployed.
- `curl.exe -sS --connect-timeout 8 --max-time 12
  https://172.208.106.244/health/status`: verified TLS; all12 services up at
  checkedAt `2026-11-04T19:54:46.172644+00:00`.
- `journalctl ... --since '2026-11-04 11:40:00' | grep -E
  'DELIVERY_FAILED|DELIVERY_HEALTHY' | tail -12`: recurring failures at roughly
  thirty-minute intervals, latest observed19:39:22UTC:
  `DELIVERY_FAILED external command failed; inspect private operator evidence`.
- `sudo find /srv/labsphere/delivery/7c39e0c212e646298ccd9515d06535decaa32188
  -maxdepth 1 -type f -printf ...`: inspect only target release evidence filenames
  and sizes. No broad traversal, extraction, deletion or marker change.
- `df -h /srv/labsphere`:126G filesystem,14G used,106G available; this observation
  exceeds controller's16GiB guard. `docker ps` confirms12 healthy containers.
- Tail target `build.log`: api-gateway image build/export completes. Prior Maven
  verify layer is cached. This is not a fresh test rerun by this assistant.
- List target scan logs sorted by mtime; newest is
  `sha256-d0ae0e012cbefe88812f73645c67445d2c6f68f3456849b75bec056cd9243bf3-scan.log`,
  matching latest built api-gateway manifest. Read header and selected
  VulnerabilityID context instead of dumping the large complete private report.
- Read `infra/delivery/backend.Dockerfile` and controller scan settings:
  `--severity HIGH,CRITICAL --exit-code 1`; runtime currently only upgrades libssl3.
- Verify CVE/fix against Ubuntu's official CVE page. No paid feature enabled.
- `git status --short`: all prior dirty/untracked journals preserved. Add this
  new journal; `git diff --check` and file existence are documentation validation.

## Confirmed CD blocker

Newest api-gateway image report identifies:

| Field | Observed value |
| --- | --- |
| CVE | CVE-2026-111497 |
| Package | libbrotli1 |
| Installed | 1.0.9-2build6 |
| Fixed | 1.0.9-2ubuntu0.1 |
| Scanner severity/source | HIGH / ubuntu |
| Image OS | Ubuntu22.04 |

The VM host is Ubuntu24.04; the vulnerable library is inside the backend's
Ubuntu22.04-based container image. Do not confuse container and host patching.
Ubuntu confirms Jammy fix1.0.9-2ubuntu0.1, published after the October17 foundation.

The pinned runtime base and narrowly scoped existing libssl3 patch retain an old
Brotli package. New image build succeeds, but its High/Critical scan returns
failure before deployment. Controller leaves previous deployment running and
retries after its normal30-minute backoff. This explains the stale frontend
despite passing main CI: deployment builds/scans the backend images before
promoting the application set. No claim that frontend feature code caused this
OS-package vulnerability. No manual GitHub deployment switch needed by this design.

Confirmed: SSH access restored; timer polls; latest main already passes CI per
earlier same-day verification; old release remains; new scan blocks. Not claimed:
new main deployed, security issue fixed, all subsequent images pass, or old live
images have just been comprehensively rescanned.

## Proposed next actions (not executed)

1. User retry existing SSH command. Restrict currently public SourceAny SSH rule
   to authorized administrator current IP(s)/32 or approved private access once
   verified; do not leave global SSH exposure as the lasting setup.
2. With remediation authorization, prepare reviewed container-base/package patch,
   retaining Java21 and all High/Critical gates. Account for Docker caching and
   verify installed fixed package, build/tests and scans for all application
   images. Do not add ignore-unfixed/allowlists or merely remove backoff markers.
3. Owner accepts reviewed source fix; normal successful exact-main CI then VM
   delivery should build/scan/promote. Operator-installed controller changes, if
   actually necessary, require their separate reviewed installation; not assumed.
4. Verify DELIVERY_HEALTHY, current.json exact accepted SHA, image labels/public
   assets/health and required functional checks. Surface CD failures better in
   a separately agreed visibility task; green GitHub CI currently is not CD proof.

## Changes / cost / recovery

Assistant changed only this local Markdown journal. User screenshot indicates
an NSG edit by the user; no assistant Azure configuration change. No service
start/stop/restart, token operation, deploy, build/scan trigger, GitHub/Jira write,
source-code patch or branch update. Existing automatic timer continued its own
polling. Existing VM/CI/storage costs continue; no new paid resources or licences.
No data deleted and no external rollback required for read-only diagnosis.
Remediation remains pending authorization/review, not silently implemented.

Source: https://ubuntu.com/security/CVE-2026-111497
