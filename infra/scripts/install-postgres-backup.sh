#!/usr/bin/env bash
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo' >&2; exit 1; }
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
mountpoint -q /srv/labsphere
python3 -m py_compile "$source_dir/scripts/postgres-backup.py"
install -d -o root -g root -m 0755 /usr/local/lib/labsphere
install -d -o root -g root -m 0700 /srv/labsphere/backups/postgres
install -o root -g root -m 0755 "$source_dir/scripts/postgres-backup.py" /usr/local/lib/labsphere/postgres-backup.py
install -o root -g root -m 0644 "$source_dir/systemd/labsphere-postgres-backup.service" /etc/systemd/system/labsphere-postgres-backup.service
install -o root -g root -m 0644 "$source_dir/systemd/labsphere-postgres-backup.timer" /etc/systemd/system/labsphere-postgres-backup.timer
systemd-analyze verify /etc/systemd/system/labsphere-postgres-backup.service /etc/systemd/system/labsphere-postgres-backup.timer
systemctl daemon-reload
# Validate one complete backup+restore through the actual unit before scheduling.
systemctl start labsphere-postgres-backup.service
systemctl enable --now labsphere-postgres-backup.timer
systemctl list-timers labsphere-postgres-backup.timer --no-pager
echo 'LOCAL_BACKUP_AND_RESTORE_SCHEDULE_ENABLED'
