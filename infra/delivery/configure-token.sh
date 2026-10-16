#!/usr/bin/env bash
# Run privately in your own SSH terminal. Never pass the credential as an argument.
set +x
set -Eeuo pipefail
[[ $EUID -eq 0 && -t 0 && -t 1 ]] || { echo 'Run with sudo in an interactive private terminal' >&2; exit 1; }
credential_dir=/etc/labsphere-delivery
credential_file=$credential_dir/github-token
[[ -d $credential_dir && ! -L $credential_dir && $(stat -c '%u:%a' "$credential_dir") == 0:700 ]] || {
  echo 'Expected root-owned0700 credential directory; run reviewed installer first' >&2; exit 1;
}
[[ ! -L $credential_file ]] || { echo 'Refusing symlink credential target' >&2; exit 1; }
if [[ -e $credential_file ]]; then
  [[ -f $credential_file && $(stat -c '%u' "$credential_file") -eq 0 ]] || { echo 'Unexpected credential target' >&2; exit 1; }
fi
umask 077
credential_temp=''
cleanup() {
  unset delivery_credential
  case "$credential_temp" in
    /etc/labsphere-delivery/.github-token.??????) rm -f -- "$credential_temp" ;;
  esac
}
trap cleanup EXIT
read -rsp 'Replacement GitHub read-only token (hidden): ' delivery_credential
printf '\n'
[[ ${#delivery_credential} -ge 20 && ${#delivery_credential} -le 300 && $delivery_credential != *[[:space:]]* ]] || {
  echo 'Invalid credential format; no file changed' >&2; exit 1;
}
credential_temp=$(mktemp /etc/labsphere-delivery/.github-token.XXXXXX)
printf '%s' "$delivery_credential" > "$credential_temp"
unset delivery_credential
chmod 0600 "$credential_temp"
mv -T -- "$credential_temp" "$credential_file"
credential_temp=''
printf 'CREDENTIAL_SAVED_PRIVATELY\n'
