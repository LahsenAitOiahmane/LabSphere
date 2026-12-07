# Verify the restarted VM, accepted PR47 deployment and developer synchronization

Date: 2026-11-06, Africa/Casablanca.

## Request and initial facts

User reports the instance is up and asks to check it. Continue the previously
authorized main synchronization and patch verification; no new main merge by the
agent, infrastructure apply, credential change or shutdown-policy change.

Read AGENTS.md/status; preserve previous task's two dirty final-checkpoint journals.
Known-host checked BatchMode/IdentitiesOnly SSH now succeeds. First bounded live
metadata check found12 healthy containers on old accepted release905e6167,
delivery timer active, read-only LabSphere theme, cac/fr and master default/OTP1,
zero temporary administrator clients/service users. Prior unreachability is
resolved; Azure power-state action itself is user-reported, not agent execution.

GitHub PR47 is independently confirmed MERGED at2026-11-06T21:17:37Z, merge
315bad31ff1911a80726c86e84d7c67ca2e38638. Main CI42295517168 passes on that exact
merge. Initial systemctl check shows delivery service activating/start: automatic
build/scan/promotion is running, not yet proven complete. No manual controller
restart or duplicate build was started by the agent.

## Commands actually executed so far

- gh pr view47 and main CI listing: confirm owner merge/source acceptance.
- SSH sudo python3 -B /home/azureuser/verify-theme-live.py: selected safe runtime,
  identity, timer and backup metadata, no credentials or environment dumps.
- systemctl show labsphere-delivery.service: safe activation/result metadata.
  Initial apk info -v output was descriptive, not a reliable version query; later
  verification must inspect selected installed-package metadata before claimingr3.
- External identity/check_public.py --theme-ready and edge/check_public.py pass:
  trusted HTTPS/root/assets/theme, HTTP308,12up, API401, raw/admin404,13 internal
  ports unreachable. This initial result proves old release availability while
  the new deployment is still building, not security-patch promotion.
- git fetch origin --prune and remote ref inventory: main advanced to315bad3,
  developer tips still the prior synchronized905e6167 file baseline; no codex refs.

## Planned continuation, not yet completed results

Normally integrate accepted315bad3 into sultan/anas, fast-forward mohamed,
preserving old histories, recording separate recovery refs and verifying exact
new-main tree before atomic push. Protect against concurrent developer changes
and remove only clean task-created worktrees inside verified workspace paths.

Observe the existing automatic deployment through bounded metadata until actual
current SHA315bad3, scanned images, installed musl/musl-utils versions and all12
healthy. Do not read private GitHub credentials, dump logs or disable image gates.
Then verify external health/theme/private boundaries and existing backup status;
record actual results and Jira evidence below. Existing23:00 Morocco shutdown
schedule remains unchanged. No new paid resource; ordinary VM/CI usage applies.

## Recovery and cleanup

Normal controller health failure restores the previous image set; image rollback
is distinct from database recovery. Do not reset main/developer branches or restore
a DB to hide failure. Keep local refs/backup/20261106-after-pr47/... for branch
recovery. No disposable fixture credentials, public ports or temporary admin needed.
Actual operator actions and completed validation will be recorded before handoff.

## Completed execution and results

### Accepted release and branch synchronization

`py -3 -u -B .tools/sync_after_pr47.py` completed successfully. The first tool
response was truncated, so its result file, live remote refs and remaining
worktrees were inspected before doing anything further; the one-shot mutation
was not repeated. Evidence: `.tools/branch-sync-after-pr47-result.json`.

| Ref | Verified remote tip after synchronization |
| --- | --- |
| main | 315bad31ff1911a80726c86e84d7c67ca2e38638 |
| sultan | 467926bb958b77f04b39abd95e2582adab514bf2 |
| mohamed | 315bad31ff1911a80726c86e84d7c67ca2e38638 |
| anas | 51f9b0e24cface5cd4c9700c16ab6cd4fe1e9bc1 |

All four trees equal `419a2327bdda13a1e4dcd176500fad745e99462b`.
Mohamed fast-forwarded; Sultan/Anas received ordinary history-preserving merges.
The script verified each previous tip and accepted main are ancestors of its new
tip, rechecked concurrent remote movement and used a normal atomic three-ref
push, without force. Main was not changed by the agent.

`git ls-remote --heads origin main sultan mohamed anas 'codex/*'` confirms these
tips and no remaining remote codex branches. The three obsolete fixture branches
were deleted in the preceding task, not again here. Recovery refs under
`refs/backup/20261106-after-pr47/` remain local. Only this task's two clean,
contained temporary worktrees were removed; previous review worktrees remain.

`gh run list --repo LahsenAitOiahmane/LabSphere ...` subsequently confirms all
three synchronization CI runs completed successfully on those exact tips:
Sultan42298442790, Mohamed42298442000, Anas42298441890.

### Automatic delivery and security patch verified live

Bounded SSH `systemctl show labsphere-delivery.service` now reports
Result=success, ExecMainStatus=0, ActiveState=inactive, SubState=dead. Inactive is
normal for the completed oneshot; `labsphere-delivery.timer` remains active.
No manual deployment invocation/restart was needed: the existing automatic
controller promoted the owner-merged main. No GitHub manual configuration change
was needed for this deployment.

Created `.tools/check-pr47-deployment.py`, uploaded with known-host checked SCP
to `/home/azureuser/check-pr47-deployment.py` and ran it via sudo Python. It reads
only selected release/image/package/scanner evidence and emits no environment,
credential, private state or raw build-log dump. It asserts:

- Current release315bad31ff1911a80726c86e84d7c67ca2e38638, previous905e6167.
- Eight application image records, each with successful controller scan marker
  and accepted-main OCI revision label. These markers are written by the
  controller only after the blocking HIGH/CRITICAL scanner exits0.
- The running frontend image ID equals the promoted frontend image ID.
- Installed `/lib/apk/db/installed` entries are **musl1.2.6-r3 AND
  musl-utils1.2.6-r3**, selected by package name without dumping the database.
- Frontend is UID101:101 with read-only root filesystem.
- Frontend scanner JSON independently decodes and has0 HIGH/CRITICAL findings.

`sudo python3 -B /home/azureuser/verify-theme-live.py` confirms all12 containers
healthy, read-only theme mount, cac theme labsphere/default locale fr, master
theme default, exactly one existing master administrator OTP credential, zero
temporary recovery clients/service users. No credential or account was changed.

### Evidence-format problem discovered; gate remained enforced

The initial `apk info -v` command gave descriptions rather than reliable version
data; corrected by parsing only the installed package-name/version records.

The standalone evidence helper initially failed JSON decoding because delivery's
`command()` sends both scanner stdout and stderr into the same `*-scan.log`.
Timestamp diagnostics and Trivy update notices can interrupt JSON writes. The
helper removes only exact recognized diagnostic line patterns, never
vulnerability entries. Five reports then independently decode (gateway,
equipment, maintenance, stock, frontend), all with0 HIGH/CRITICAL. Calibration,
document and notification reports remain non-decodable; no independent recount
is claimed for these three. Their successful scanner exit gates and revision
labels are verified. The deployed patch's frontend report is independently
readable and verified. This is an evidence-format limitation, not a failed scan
or relaxed gate. No raw scanner/build logs or secrets were copied into this
journal. Follow-up: separate scanner JSON stdout from diagnostic stderr and add
an appropriate regression check in a reviewed future change.

### Public verification after promotion

Executed locally with ordinary certificate validation, after current release
confirmed315bad3:

```powershell
py -3 -B infra/identity/check_public.py --theme-ready
py -3 -B infra/edge/check_public.py
```

Both exit0. Root and two built assets200; HTTP redirects308 to HTTPS;
`/health` reports all12 services up. Native PKCE login and LabSphere theme assets
available. Anonymous API401; admin, raw realms, actuator, Swagger/OpenAPI404.
Ports5432,5672,6379,8080–8088 and15672 unreachable externally. No new public
service ports, NSG change, certificate bypass or password login was introduced.

### Fresh backup and isolated restore

Previous verified set was from November5. Ran the already-installed backup
workflow, without altering its configuration:

```sh
sudo systemctl start --no-block labsphere-postgres-backup.service
sudo systemctl show labsphere-postgres-backup.service -p ActiveState -p SubState -p Result -p ExecMainStatus
sudo systemctl is-active labsphere-postgres-backup.timer
sudo python3 -B /home/azureuser/verify-theme-live.py
```

Service completed Result=success, ExecMainStatus=0; timer active. New verified set
`20261106T214158Z-519421e7`, checked2026-11-06T21:42:14.564313Z
(22:42:14 Casablanca), duration13.65s. Isolated restore verification passed for
cac, keycloak and postgres, including administrator OTP recovery check. This
did not restore/overwrite any live database. Existing retention/cleanup policy
ran normally; no global Docker prune or broad filesystem deletion was used.

### Jira and completion

SCRUM-127 comment10171 records owner merge, main CI/CD, actual fixed packages,
image gates, public/identity checks, fresh restore-tested backup and the scanner
evidence-format limitation. Listed available transitions first, then moved
SCRUM-127 from In Review to **Done**, confirmed by Jira, because its source and
live acceptance criteria now pass. SCRUM-67 remains Done; comment10172 records
exact new branch tips/trees, ancestry preservation and successful branch CI.
No unrelated developer story, sprint schedule or assignee was changed.

## Cost, cleanup and next steps

No Azure resource, SKU, network rule or paid service added. Routine existing VM
build/scan/backup compute, disk retention and GitHub Actions consumption apply;
no new price estimate is inferred. User started the VM; its existing23:00
Morocco shutdown policy was left unchanged. Availability is verified now, not a
promise of24/7 uptime under that schedule.

Keep recovery refs and the previous known-good delivery image set. The read-only
verification helper is disposable and contains no secrets; remove its uploaded
copy after validation. Executed fixed-path, nonrecursive
`rm -- /home/azureuser/check-pr47-deployment.py` successfully after validation;
the local helper remains available. `git diff --check` passed. Root-owned scanner
evidence stays on the VM. Root working
branch remains lahsen; prior dirty journals are preserved. This journal is saved
locally and is not claimed as a newly published/merged repository document.

Developers can fetch/pull their synchronized branches and continue their assigned
features. Future accepted main changes should follow the same passing-CI and
automatic-build/scan/health-promotion path demonstrated here. Technical feature
work remains as described in docs/reports/2026-11-06-technical-next-steps.md;
healthy service foundations do not imply those business features are finished.
