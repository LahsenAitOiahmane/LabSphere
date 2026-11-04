# Diagnose accepted-main changes not appearing on Azure

Date: 2026-11-04 (Africa/Casablanca).

## Request and scope

User reports merging a friend's frontend change but seeing the old VM interface,
and asks whether CD exists or needs manual GitHub setup. Diagnosis only: do not
infer permission to deploy, bypass security gates, rotate credentials, restart
the VM/services, change network rules, merge PRs or synchronize active branches.

Used internal-knowledge search skill to compare implementation/history with live
evidence. Used Azure Compute's VM Troubleshooter after SSH timed out, retaining
read-only diagnostics and not performing extension-backed commands or remediation.

## Actual execution / commands and purposes

- Read `AGENTS.md` and applicable skill instructions. `git status --short` showed
  existing dirty README journal and two untracked October17 follow-up journals;
  all preserved. No local checkout reset or branch switch.
- `git remote -v`, `gh run list --branch main --limit 8 --json ...`,
  `gh pr view 29 --json title,mergedAt,mergeCommit,files`: identify accepted change.
- `git fetch origin`, `git log -3 ... origin/main`: update local remote-tracking
  refs only; main advanced to `7c39e0c212e646298ccd9515d06535decaa32188` and
  sultan to `2aad7dd`; remote tag `release` fetched. No remote write.
- `gh run view 41824116466 --json ...`: exact main push CI succeeds with Backend
  quality, Frontend quality, Platform safety and Secret scan all successful.
- `gh api repos/LahsenAitOiahmane/LabSphere/actions/workflows/ci.yml`: verify active
  CI workflow ID `385551417`, matching the controller's pinned workflow.
- Read `infra/delivery/README.md`, `delivery.py`, `.service` and `.timer`, plus
  selected edge/health routes. Verify documented fixed main-only controller,
  successful exact-SHA CI gate, build/scan/health/rollback and two-minute polling.
- Attempt SSH using existing Downloads PEM by path only, with BatchMode,
  IdentitiesOnly, StrictHostKeyChecking and ConnectTimeout10 to
  `azureuser@172.208.106.244`. Intended commands were read-only systemd state,
  timer, journal and first line of release state. SSH **timed out on port22**;
  none of those guest commands executed. No PEM/token contents read or logged.
- `Get-Command az -ErrorAction SilentlyContinue`: no Azure CLI found on PATH.
  No Azure management-plane connector was available in inspected tool metadata.
  Power/provisioning/agent/NSG/effective-route state therefore unverified.
- `curl.exe` with bounded connection/total time, ordinary CA verification:
  HTTPS `/health` HEAD200, root HTML200, `/health/status`200. No TLS bypass.
- Root currently references `/assets/index-BljgJNNB.js` and
  `/assets/index-EdxPmbzC.css`; HTML Last-Modified seen on health SPA fallback is
  `Sat, 17 Oct 2026 17:36:34 GMT`. This supports stale assets, not a verified
  exact deployed Git SHA. Public state reports all12 services up, checkedAt
  `2026-11-04T12:13:58.659219+00:00`; service health is not release freshness.
- Read main's `frontend/src/App.tsx`: accepted source imports EquipmentSearch,
  consistent with PR29's equipment-search demo changes.
- Atlassian accessible-resource lookup, Rovo search for LabSphere main VM delivery,
  then Confluence page425986 read: historical October17 record explicitly documents
  normal automatic main polling, build and DELIVERY_HEALTHY on PR23, without a
  manual branch deployment. Historical success is not current runtime success.
- Read Microsoft's Linux SSH troubleshooting guidance to avoid inferring a
  network-layer cause from a timeout alone.

## Verified findings and unknowns

PR29, `Add equipment search demo, tests and docs`, merged at
`2026-11-04T11:49:54Z`; exact main SHA above. Main push CI41824116466 succeeded;
CodeQL41824116427 skipped, not passed. GitHub CI does not itself deploy to Azure.

CD was implemented as a **VM-resident systemd service/timer**, not a fourth
GitHub Actions workflow or generic privileged self-hosted runner. The installed
controller should poll main, require its successful four-job push CI, build and
scan images, deploy and check health, then record `current.json`. Existing
read-only repository/Actions token is entered privately on the VM; no routine
GitHub deployment button or new Actions secret is required by this design.

The source timer polls after boot and every two minutes plus up to15s jitter.
Build time is additional. Failed attempts can back off30minutes. Small free disk,
token/API issues, stopped/missing timer or build/security/health failures are
possible investigation branches, **not diagnosed causes**. Controller logs and
current.json are required to distinguish them. Do not bypass a security scan.

Public HTTPS is responding, with fresh sanitized twelve-service health. SSH is
unreachable from this workstation. That does not prove the VM is stopped, a bad
key, a specific NSG rule, or that CD was never implemented. No exact latest
deployed SHA or guest delivery status could be verified this turn.

## Problems and handling

- Combined early output was truncated; selected skill instructions were reread
  completely on their own before use. No instruction read delegated.
- Initial guessed `infra/delivery/controller.py` absent; enumerated tracked files
  and read actual `delivery.py` instead. No source changed.
- PowerShell wildcards in `rg` arguments were invalid; repeated using a directory
  and `-g '*.py'` / `-g '*.conf'`.
- First Rovo request limit5 rejected (minimum10); repeated with10 successfully.
- SSH timeout remains unresolved; no credential reset/port opening/restart or
  extension-backed Run Command attempted. Management-plane safety state unknown.

## Proposed user diagnostics (NOT executed on VM)

In the user's existing trusted VM shell, run only:

```bash
sudo systemctl status labsphere-delivery.timer --no-pager
sudo systemctl status labsphere-delivery.service --no-pager
sudo journalctl -u labsphere-delivery.service -n 40 --no-pager
sudo cat /srv/labsphere/delivery/current.json
```

Return status/error/release output only; never token/private-key files. Alternatively
restore authorized SSH access from the trusted client address after checking the
actual NSG/routing/sshd state. Do not open SSH globally or reset working credentials
as an unsupported guess. Then inspect phase-specific private build/scan logs if
the safe controller journal identifies them; apply only a separately authorized
repair and validate exact main SHA plus public UI assets afterward.

## Changes / cost / rollback / next steps

Only this new local journal added. No app, cloud, delivery, workflow, issue or PR
mutation, no deployment/CI trigger and no new service/licence charge. Existing
VM/storage/IP/platform usage continues. No material data deleted; no external
rollback needed. Local remote-tracking fetch and journal are the only local
changes from diagnosis. Final documentation validation: file exists and tracked
diff whitespace check; no app tests needed for diagnosis-only journal.

Root cause remains open pending guest delivery evidence. No claim of recovery or
live new release. Skill-guided historical/current comparison informed this bounded
answer; completed source CI must not be mistaken for completed CD.

Sources:
- https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/41824116466
- https://github.com/LahsenAitOiahmane/LabSphere/pull/29
- `infra/delivery/README.md`, `infra/delivery/delivery.py`, systemd units
- https://lahsenaitoihmane.atlassian.net/wiki/spaces/SD/pages/425986
- https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-machines/linux/troubleshoot-ssh-connection
