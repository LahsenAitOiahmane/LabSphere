#!/usr/bin/env bash
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo' >&2; exit 1; }
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
install -d -o root -g root -m 0755 /opt/labsphere-edge
install -o root -g root -m 0644 "$source_dir/collect_health.py" /opt/labsphere-edge/collect_health.py
install -o root -g root -m 0644 "$source_dir/labsphere-health.service" /etc/systemd/system/labsphere-health.service
install -o root -g root -m 0644 "$source_dir/labsphere-health.timer" /etc/systemd/system/labsphere-health.timer
systemctl daemon-reload
systemctl start labsphere-health.service
systemctl enable --now labsphere-health.timer
