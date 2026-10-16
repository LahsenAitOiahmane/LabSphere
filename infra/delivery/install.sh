#!/usr/bin/env bash
# Reviewed operator install only. Does not enable the timer or read a credential.
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo on the prepared VM' >&2; exit 1; }
mountpoint -q /srv/labsphere
mountpoint -q /var/lib/docker
python3 -c 'import sys; assert sys.version_info >= (3, 12)'
command -v git >/dev/null
docker compose version >/dev/null
if systemctl is-active --quiet labsphere-delivery.service; then
  echo 'Stop/wait for the current delivery before replacing the controller' >&2
  exit 1
fi
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
install -d -o root -g root -m 0700 /srv/labsphere/delivery /etc/labsphere-delivery /opt/labsphere-delivery
for target in /opt/labsphere-delivery/delivery.py /etc/systemd/system/labsphere-delivery.service /etc/systemd/system/labsphere-delivery.timer; do
  [[ ! -L $target ]] || { echo 'Refusing symlink install target' >&2; exit 1; }
  if [[ -e $target ]]; then
    [[ $(stat -c '%u' "$target") -eq 0 ]] || { echo 'Unexpected install target owner' >&2; exit 1; }
    cp -p --no-clobber "$target" "$target.before-delivery-update"
  fi
done
install -o root -g root -m 0700 "$source_dir/delivery.py" /opt/labsphere-delivery/delivery.py
install -o root -g root -m 0700 "$source_dir/configure-token.sh" /opt/labsphere-delivery/configure-token.sh
install -o root -g root -m 0644 "$source_dir/labsphere-delivery.service" /etc/systemd/system/labsphere-delivery.service
install -o root -g root -m 0644 "$source_dir/labsphere-delivery.timer" /etc/systemd/system/labsphere-delivery.timer
systemd-analyze verify /etc/systemd/system/labsphere-delivery.service /etc/systemd/system/labsphere-delivery.timer
systemctl daemon-reload
printf 'CONTROLLER_INSTALLED_NOT_ENABLED\n'
