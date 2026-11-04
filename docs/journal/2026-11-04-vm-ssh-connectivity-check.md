# VM SSH connectivity check

Date: 2026-11-04 (Africa/Casablanca).

## Request / user-reported evidence

User cannot connect to the VM either. Exact user error and method are not yet
provided. Follow-up to the same day's main-to-VM delivery diagnosis; neither
SSH nor CD root cause is established. Read-only diagnosis only.

## Actual execution and purpose

- Read AGENTS.md and Azure Compute skill, VM Troubleshooter workflow, symptom
  router and Linux SSH reference completely. Follow read-only evidence-first
  guidance; no reset/restart or extension-backed operation without verified
  management-plane safety and separate remediation authority.
- Retried SSH with existing PEM path, not its contents, using BatchMode,
  IdentitiesOnly, StrictHostKeyChecking and ConnectTimeout8, to
  `azureuser@172.208.106.244`, requesting only `true`. Result:
  `ssh: connect to host 172.208.106.244 port 22: Connection timed out`.
  Remote command did not execute; no authentication rejection was observed.
- `curl.exe -sS --connect-timeout 8 --max-time 12
  https://172.208.106.244/health/status`: ordinary verified HTTPS returns fresh
  JSON with all12 services up, checkedAt `2026-11-04T12:25:28.145645+00:00`.
  Therefore public web/collector remain reachable even though this SSH path
  fails; do not assume whole-host outage or current release freshness.
- Read official Microsoft Linux SSH troubleshooting documentation, especially
  NSG effective rules/IP flow, routing and sshd checks. Timeout alone does not
  establish which layer is responsible.
- Test-Path confirmed this new journal name unused; apply_patch creates it.
  Run local `git diff --check` and file-existence check for documentation QA.

## Findings / limitations

Observed problem is SSH reachability from this workstation, while public HTTPS
and sanitized service-health collection still work. NSG source-IP restriction,
route/client network, guest firewall or sshd are candidates, not verified causes.
A timeout does not establish a wrong SSH private key. Azure power/provisioning,
agent state, NIC/subnet effective NSGs and routes remain unverified: no authenticated
Azure management tooling available in the preceding inspection. Do not run an
extension or reset based on guesses. Need exact user error and portal evidence.

## Proposed user checks (not executed)

Open Azure Portal > Virtual machines > vm-labsphere-dev-01:
1. Overview: inspect Status and current Public IP.
2. Networking/Network settings: inspect inbound SSH/TCP22 rule, priority, action
   and allowed source. Compare allowed source with the user's current public IP;
   do not assume a previously allowed home IP has remained unchanged.
3. Send exact terminal error and screenshot of inbound rules. Do not send keys,
   passwords or tokens. Do not open port22 to Any/0.0.0.0/0 or change rules yet.

If network policy is valid, next diagnose guest sshd/firewall through an existing
trusted console, subject to console prerequisites. Current CD service/log/release
inspection still awaits safe guest access. No VM restart recommended as a guess.

## Changes / cost / rollback / next steps

Only this local Markdown journal added. Existing dirty/untracked journals remain
untouched; no app/network/credential/VM/GitHub/Jira settings changed. No new paid
resources or CI runs; existing hosting charges continue. No material data deleted
and no external rollback required. Root cause and remediation remain open pending
requested evidence. Azure skill's safety guidance kept this check read-only.

Source: https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-machines/linux/troubleshoot-ssh-connection
