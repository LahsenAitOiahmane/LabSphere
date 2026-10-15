#!/usr/bin/env bash
# Run on the VM from the transferred infra directory. Never outputs secrets.
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo' >&2; exit 1; }
mountpoint -q /srv/labsphere
mountpoint -q /var/lib/docker
mountpoint -q /var/lib/containerd
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/../compose" && pwd)
target_dir=/srv/labsphere/deploy/dependencies
secrets_dir=/srv/labsphere/config/secrets
install -d -m 0700 "$secrets_dir"
for secret in postgres_admin_password keycloak_db_password equipment_db_password maintenance_db_password calibration_db_password stock_db_password document_db_password notification_db_password rabbitmq_admin_password redis_password keycloak_admin_password; do
    if [[ ! -e $secrets_dir/$secret ]]; then
        (umask 077; openssl rand -hex 32 > "$secrets_dir/$secret")
    fi
    [[ $(wc -c < "$secrets_dir/$secret") -eq 65 ]] || { echo 'Unexpected credential format' >&2; exit 1; }
    chown root:root "$secrets_dir/$secret"
    # Parent is root-only. Read-only bind mounting makes each granted secret
    # readable to the image's non-root process without exposing the host folder.
    chmod 0444 "$secrets_dir/$secret"
done
install -d -m 0755 "$target_dir"
cp -a "$source_dir/." "$target_dir/"
find "$target_dir" -type d -exec chmod 0755 {} +
find "$target_dir" -type f -exec chmod 0644 {} +
chmod 0755 "$target_dir/postgres/init.sh"
cd "$target_dir"
docker compose config --quiet
docker compose pull --quiet
docker compose up -d --wait --wait-timeout 360
docker compose ps
docker compose exec -T postgres psql -U postgres -d cac -Atc 'SELECT version();'
curl -fsS http://127.0.0.1:8081/realms/cac/.well-known/openid-configuration > /dev/null
printf 'DEPENDENCIES_HEALTHY\n'
