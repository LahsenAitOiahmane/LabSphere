#!/usr/bin/env bash
# Reviewed operator install. Does not change Azure NSGs, Docker or credentials.
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo' >&2; exit 1; }
command -v nginx >/dev/null
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
config=labsphere-http.conf
if [[ ${1:-} == --https && $# -eq 1 ]]; then
  config=labsphere-https.conf
elif [[ $# -ne 0 ]]; then
  echo 'Usage: install.sh [--https]' >&2; exit 1
fi
target=/etc/nginx/sites-enabled/labsphere-http.conf
default=/etc/nginx/sites-enabled/default
[[ ! -L $target ]] || { echo 'Refusing a symlink target' >&2; exit 1; }
if [[ -e $target ]]; then
  [[ -f $target && $(stat -c '%u' "$target") -eq 0 ]] || exit 1
fi
if [[ -e $default || -L $default ]]; then
  [[ -L $default && $(readlink "$default") == /etc/nginx/sites-available/default ]] || {
    echo 'Unexpected default site; inspect manually' >&2; exit 1;
  }
fi
backup=$(mktemp -d /etc/nginx/labsphere-before.XXXXXXXX)
chmod 0700 "$backup"
had_target=false
had_default=false
if [[ -f $target ]]; then cp -p "$target" "$backup/labsphere-http.conf"; had_target=true; fi
if [[ -L $default ]]; then had_default=true; fi
restore() {
  if $had_target; then
    install -o root -g root -m 0644 "$backup/labsphere-http.conf" "$target"
  else
    rm -f -- /etc/nginx/sites-enabled/labsphere-http.conf
  fi
  if $had_default; then ln -s /etc/nginx/sites-available/default "$default"; fi
}
install -o root -g root -m 0644 "$source_dir/$config" "$target"
if $had_default; then unlink "$default"; fi
if ! nginx -t; then restore; echo 'Validation failed; old files restored' >&2; exit 1; fi
if systemctl is-active --quiet nginx; then
  if ! systemctl reload nginx; then restore; nginx -t && systemctl reload nginx; exit 1; fi
else
  if ! systemctl start nginx; then restore; exit 1; fi
fi
systemctl enable nginx
printf 'LABSPHERE_EDGE_INSTALLED config=%s backup=%s\n' "$config" "$backup"
