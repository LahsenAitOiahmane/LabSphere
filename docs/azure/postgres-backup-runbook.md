# Development PostgreSQL backups and restore drills

Date: 2026-10-15. Local backup/restore implemented and tested; off-VM copy pending.

## What runs

Root service labsphere-postgres-backup.service runs daily via its matching timer:
20:30 Africa/Casablanca with 0-5 minutes randomized delay and catch-up after the
next boot if missed. This is before the VM's reported 23:00 auto-shutdown.
It backs up cac, keycloak, postgres and global database roles into custom-format
logical dumps plus globals SQL. The live cluster is never stopped or restored.
Each database has its own consistent dump; there is no cross-database snapshot.

Location: /srv/labsphere/backups/postgres/<UTC timestamp>-<random suffix>/.
Directory 0700, files 0600, root-owned. Includes role password hashes and Keycloak
credentials/OTP data: treat all backup artifacts as secrets. Never paste, email,
commit or put them in the application documents container. SQL error logs are
root-only too. SHA-256 detects accidental corruption, not compromise by root.

Each backup runs an isolated restore using the source container's exact local
image ID, not an unpinned new image. Disposable container has no network, ports,
live mounts, cloud permissions or persistent volumes. It uses bounded memory,
tmpfs data, read-only root and a unique test administrator. Trust authentication
is only for that isolated throwaway server; live SCRAM settings are unchanged.
Drill restores roles/databases and checks ownership inventory, table readability,
Keycloak permanent-admin OTP presence and service database isolation. It does not
perform browser login or prove every source row against an independent snapshot.

Only after success are older verified sets pruned to seven newest sets. Partial,
failed, unknown-file and unverified directories are kept for operator diagnosis.
Repeated manual runs consume retention slots: this is seven sets, not seven
calendar days. Under daily successful operation, that is roughly one week.

## Operator commands

Run on the VM, never from a developer's local PowerShell without SSH:

```bash
# View schedule and last job status (oneshot service being inactive is normal).
sudo systemctl list-timers labsphere-postgres-backup.timer --no-pager
sudo systemctl show labsphere-postgres-backup.service -p Result -p ExecMainStatus
sudo journalctl -u labsphere-postgres-backup.service -n 30 --no-pager

# Create an additional backup and isolated restore test through the real unit.
sudo systemctl start labsphere-postgres-backup.service

# List backup metadata only; do not print globals.sql or dump contents.
sudo find /srv/labsphere/backups/postgres -maxdepth 2 -name verified.json -print
sudo du -sh /srv/labsphere/backups/postgres

# Repeat a non-destructive isolated drill against one exact backup path.
sudo python3 /usr/local/lib/labsphere/postgres-backup.py verify \
  --set /srv/labsphere/backups/postgres/20261015T123549Z-deb85952

# Disable future runs without deleting backups or live databases.
sudo systemctl disable --now labsphere-postgres-backup.timer
```

Failed tasks leave a nonzero systemd result and root-only backup/restore logs.
External failure notifications are not yet implemented. Inspect disk usage and
the specific failure before retrying; do not print SQL logs into shared chats.
Timeout/host failure can leave an isolated test container: inspect its exact
generated name and labsphere.backup-restore-test=true label before removal.
Do not use docker compose down -v or restore into the live postgres service.

## Recovery limitations and next layer

The backup directory and live Docker volumes share the same managed data disk.
This protects against logical mistakes but not data-disk loss, malicious root,
or regional failure. No disaster-recovery-ready claim is made. Daily logical
dumps target roughly a day of recoverable history while scheduled runs succeed;
the actual recovery point worsens during VM shutdown or backup failure. Restore
runtime observed for today's small dev data is not a production RTO guarantee.

Before real users/data:

1. Create a separate private backups container (or separately governed storage
   account for stronger isolation) with anonymous/key access disabled. Keep the
   existing HTTPS/subnet restrictions. Do not create storage keys/SAS workarounds.
2. Grant a backup-specific identity only the necessary scoped data access. On this
   single VM, its system identity is shared, not per-container isolation; don't
   assume a separate container grant protects backup data from VM administrators.
3. Implement managed-identity upload, unique names, hash-checked read-back and a
   restore from the downloaded off-VM copy. Uploads, retries and failures must be
   observable; a local success alone cannot count as an off-VM success.
4. Choose cloud retention, version/soft-delete lifecycle and optional independent
   immutable/cross-region copies explicitly. Do not lock WORM policies casually.
5. Protect recovery configuration and secret escrow separately. These dumps contain
   PostgreSQL role hashes and Keycloak data, but not all Compose secrets, Azure
   access, application config, RabbitMQ messages or Blob documents. Credentials may
   need controlled reset/rotation after a full VM rebuild.
6. Add failure/staleness alerts and WAL/PITR or managed PostgreSQL for tighter RPO.
   Review tmpfs/memory/time limits as data grows; drill must fail rather than
   silently skip oversized data. Recovery into a replacement environment requires
   explicit operator approval, compatible PostgreSQL extensions/settings and a
   separate cutover plan.

## Deployment sources and validation

infra/scripts/install-postgres-backup.sh installs the Python job and systemd
units. It validates syntax/unit definitions, starts the real service once, then
enables the timer only after success. It does not initialize disks or redeploy
the application stack. Existing live configuration and secrets are preserved.

Safety tests: sudo python3 infra/scripts/test-postgres-backup.py in a staged source
directory. Tests use disposable synthetic fixtures only, not real backup sets.

See [execution journal](../journal/2026-10-15-postgres-backups-and-budget-alerts.md).

Sources: [pg_dump](https://www.postgresql.org/docs/16/app-pgdump.html),
[pg_dumpall](https://www.postgresql.org/docs/16/app-pg-dumpall.html),
[pg_restore](https://www.postgresql.org/docs/16/app-pgrestore.html).
