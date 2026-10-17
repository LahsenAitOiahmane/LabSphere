#!/usr/bin/env bash
# Install only after trusted issuance and explicit owner's ACME agreement approval.
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo' >&2; exit 1; }
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
test -x /snap/bin/certbot
test -f /etc/letsencrypt/live/172.208.106.244/fullchain.pem
install -d -o root -g root -m 0755 /etc/letsencrypt/renewal-hooks/deploy
install -o root -g root -m 0755 "$source_dir/renew-nginx.sh" /etc/letsencrypt/renewal-hooks/deploy/labsphere-nginx
install -o root -g root -m 0644 "$source_dir/labsphere-cert-renew.service" /etc/systemd/system/labsphere-cert-renew.service
install -o root -g root -m 0644 "$source_dir/labsphere-cert-renew.timer" /etc/systemd/system/labsphere-cert-renew.timer
systemctl daemon-reload
systemctl enable --now labsphere-cert-renew.timer
