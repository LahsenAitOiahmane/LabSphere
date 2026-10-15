# PostgreSQL backups, isolated restore drill and Azure budget setup

Date: 2026-10-15 (Africa/Casablanca). Status: local backups installed, two isolated
restore drills passed, daily timer enabled. Azure budget and off-VM copies pending
authenticated operator actions; no claim that those are active.

## Authorization and scope

User approved PostgreSQL backups, a restore test and budget alerts. User separately
approved a USD 50 monthly budget with actual-cost alerts at USD 25/40/50 (50/80/100%).
Resource-group scope is rg-labsphere-dev; use the previously supplied Outlook email
for delivery, without copying that address into tracked source. Budget alerts are
notifications, not a hard spending limit or authorization for automatic shutdown.

## Initial checks and commands

- Read AGENTS.md and Azure Storage/Azure Cost skill files. Storage guidance applies
  to separate backup storage. Cost skill was inspected; its cost-query/optimization
  workflows do not implement budget creation, so official budget documentation is
  used for that step instead.
- Get-Command az locally and command -v az on VM found no Azure CLI. Available
  tools include no Azure management connector. Browser inventory showed no open
  authenticated Azure tab. No management credentials were requested or exported.
- Existing verified SSH key/host used for sudo -n true, findmnt, stat, Compose ps,
  PostgreSQL database inventory, backup file inventory, systemctl list-timers and
  command -v openssl. All four dependencies healthy; cac/keycloak/postgres present;
  backup directory initially empty; persistent data disk mounted as expected.
- Read Compose, database initialization, existing verification script and Git
  status to preserve existing configuration and service boundaries.
- A stdin-fed SSH preflight ended after Compose exec consumed remaining stdin.
  Repeated remaining read-only checks with stdin redirected from /dev/null.
- Created infra/systemd and granted the existing CodexSandboxUsers group Modify
  on that new directory only, matching the earlier narrow workspace ACL workaround.
  No SSH key permission changes.

## Implementation

Added infra/scripts/postgres-backup.py, install-postgres-backup.sh and dedicated
systemd service/timer sources. Added LF attributes for Python and unit files.
Added ignore rules for backup directories, PostgreSQL dump files and Python cache.

The operator-only job dumps global roles (including sensitive SCRAM hashes) and
custom-format archives of cac, keycloak and postgres using the running PostgreSQL
16 image tools. Root-only directory/files (0700/0600), a lock, required persistent
mounts, checksums, fsync and a publish rename protect the local backup process.
This is not a single cross-database consistent snapshot, WAL/PITR, independent
off-host backup, or configuration/secret-file backup. Account/disk encryption
does not replace an independent recovery copy or separately protected secrets.

Each completed set is restored into a random, labeled disposable container from
the exact local source image ID. No network/ports, live volume, host bind mount or
cloud role attached. Read-only root plus bounded tmpfs data, 2 GiB memory, 1 CPU,
and no-new-privileges. Trust authentication is confined to this network-none test
container; the live database authentication is not modified. Restore uses a unique
bootstrap operator, restores source roles/owners/ACLs, exits on SQL errors, compares
schema/table/sequence ownership inventory, scans every restored table, checks the
permanent Keycloak administrator's OTP presence, and checks service DB isolation.
This does not prove an end-user Keycloak login or compare every source row value.

After successful validation, keep seven newest verified sets. Retention deletes
only explicit allowlisted regular files in validated direct child directories;
no recursive deletion, symlink traversal, partial-set deletion or unknown-file
deletion. Failed/partial sets remain for diagnosis and need operator disk review.
All containers removed by the drill must match its generated name and test label.

Timer: daily 20:30 Africa/Casablanca, up to five minutes jitter, Persistent=true
catch-up after shutdown. Requires Docker and persistent mounts. Maximum job runtime
30 minutes. Deployment starts the real unit once and only enables its timer after
success. Service failure is visible in systemd; external backup-failure alerting
is not configured by this change.

## Execution and validation

Executed using the existing pinned-host SSH connection (azureuser@172.208.106.244):

```bash
mktemp -d /tmp/labsphere-backup-20261015.XXXXXX
# Returned /tmp/labsphere-backup-20261015.zCT2jq; scp -r transferred scripts/systemd.
sudo bash /tmp/labsphere-backup-20261015.zCT2jq/scripts/install-postgres-backup.sh
# Installer runs py_compile, systemd-analyze verify, installs exact files,
# systemctl daemon-reload, start service, then enable --now timer.
sudo systemctl show labsphere-postgres-backup.service -p ActiveState -p SubState -p Result
sudo journalctl -u labsphere-postgres-backup.service -n 12 --no-pager
sudo systemctl is-enabled labsphere-postgres-backup.timer
sudo systemctl is-active labsphere-postgres-backup.timer
sudo systemctl list-timers labsphere-postgres-backup.timer --no-pager
sudo find /srv/labsphere/backups/postgres -maxdepth 2 -printf '%m %u %P %s bytes\n'
sudo du -sh /srv/labsphere/backups/postgres
sudo docker ps -a --filter label=labsphere.backup-restore-test=true
sudo python3 /tmp/labsphere-backup-20261015.zCT2jq/scripts/test-postgres-backup.py
sudo python3 /usr/local/lib/labsphere/postgres-backup.py verify \
  --set /srv/labsphere/backups/postgres/20261015T123549Z-deb85952
sudo docker compose -f /srv/labsphere/deploy/dependencies/compose.yaml ps
```

Actual results:

- Installer exited 0; Python syntax and systemd units validated.
- Backup set /srv/labsphere/backups/postgres/20261015T123549Z-deb85952 created.
  cac.dump 3400 bytes; keycloak.dump 253160; postgres.dump 1084; globals.sql 2618;
  entire directory roughly 288 KiB including metadata and filesystem blocks.
- First actual-unit restore passed cac/keycloak/postgres in 12.82 seconds;
  repeated drill passed all three in 12.89 seconds. Checksums, schema ownership,
  all-table readability, permanent-admin OTP and service DB isolation passed.
- Generated test containers removed after both drills; filtered inventory empty.
  No persistent database volume, real backup set or application record deleted.
- Seven safety tests passed in 0.022 seconds: valid inventory, corruption,
  symlinks, directory permissions, out-of-root path, seven-set retention and
  preservation of unknown/unverified data. Tests only removed their disposable
  synthetic fixtures; no real backup retention deletion occurred (one set exists).
- All artifact files root 0600, set/root directory root 0700. Four live dependency
  containers remained healthy without recreation, restart or port changes.
- Service Result=success, inactive/dead is normal for completed oneshot. Timer
  enabled/active, first next elapse shown 2026-10-15 20:33:41 UTC by this VM.
  systemd-analyze calendar confirms explicit Africa/Casablanca input. Its installed
  tzdata 2026e currently reports that zone +0000; no host timezone or tzdata changed.
  Use the timer's reported next-elapse rather than assuming a fixed UTC offset.
- New backup and budget runbooks capture operator commands and limitations.
- Final checks: azureuser could not read globals.sql; Keycloak OIDC endpoint
  HTTP 200. git check-ignore confirms dump/backup/cache patterns. git diff --check
  reports no tracked whitespace errors, but new untracked files are outside that
  command's coverage.
- No Azure budget created, no cloud backup uploaded, and no email delivery tested.

## Azure boundaries and cost

No Azure CLI/management session currently available. Budget threshold approved;
actual budget creation remains pending authenticated Azure Portal/Cloud Shell.
No VM permission will be broadened to manage billing.

Separate private backup container/access still needed for off-VM copies; do not
upload PostgreSQL credentials into the document-service container. No cloud role,
firewall, retention rule or container has been modified by this task yet.

Local dumps use existing VM/disk capacity, temporarily extra CPU/RAM/IO, and no
new paid Azure service. Cloud copies would incur stored bytes/transactions and
possibly retention/egress charges. Budget alerts do not stop spending and can lag
reported usage. VM auto-shutdown leaves managed disks, public IP and Blob charges.

## Rollback / cleanup / next steps

Stop/disable only labsphere-postgres-backup.timer to stop future runs. Preserve
verified backups; do not delete the database volume or data disk. Any interrupted
test container must be identified by its exact name/test label before removal.
Do not run restore commands against the live Compose postgres service.
Installer/source staging remains at the exact temporary directory above (no
credentials or backup data inside). Installed sources are under
/usr/local/lib/labsphere and /etc/systemd/system; backup data remains on the data
disk. No Git commit/push/PR or paid Azure resource creation was performed.

Next: authenticated budget creation/GET validation; separate backup container and
least-privilege access; off-VM transfer/read-back restore; recovery-secret escrow;
backup-failure notifications; appropriate PITR/cross-region recovery before prod.

## Sources

- https://www.postgresql.org/docs/16/app-pgdump.html
- https://www.postgresql.org/docs/16/app-pg-dumpall.html
- https://www.postgresql.org/docs/16/app-pgrestore.html
- https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets
