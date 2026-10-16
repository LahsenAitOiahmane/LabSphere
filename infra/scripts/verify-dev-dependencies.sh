#!/usr/bin/env bash
# Non-destructive operational checks; never prints secrets.
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo' >&2; exit 1; }
cd /srv/labsphere/deploy/dependencies
docker compose config --quiet
for service in postgres rabbitmq redis keycloak; do
    id=$(docker compose ps -q "$service")
    [[ -n $id && $(docker inspect --format '{{.State.Health.Status}}' "$id") == healthy ]]
    printf '%s: healthy\n' "$service"
done
sql_checks=$(docker compose exec -T postgres psql -U postgres -d cac -v ON_ERROR_STOP=1 -At <<'SQL'
SELECT 'service_roles_valid=' || (count(*) = 6 AND bool_and(NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole))
FROM pg_roles WHERE rolname IN ('svc_equipment','svc_maintenance','svc_calibration','svc_stock','svc_document','svc_notification');
SELECT 'service_schemas_valid=' || (count(*) = 7) FROM pg_namespace
WHERE nspname IN ('equipment','maintenance','calibration','stock','document','notification','audit');
SELECT 'cross_schema_usage_denied=' || NOT has_schema_privilege('svc_equipment', 'stock', 'USAGE');
SELECT 'cross_identity_db_denied=' || NOT has_database_privilege('svc_equipment', 'keycloak', 'CONNECT');
SQL
)
printf '%s\n' "$sql_checks"
if grep -q '=false$' <<< "$sql_checks"; then
    echo 'ERROR: PostgreSQL isolation checks failed' >&2
    exit 1
fi
docker compose exec -T postgres bash -c 'export PGPASSWORD="$(cat /run/secrets/equipment_db_password)"; psql -h 127.0.0.1 -U svc_equipment -d cac -v ON_ERROR_STOP=1 -Atc "SELECT current_user"'
if docker compose exec -T postgres bash -c 'PGPASSWORD=deliberately-invalid psql -h 127.0.0.1 -U svc_equipment -d cac -Atc "SELECT 1"' >/dev/null 2>&1; then
    echo 'ERROR: invalid PostgreSQL password accepted' >&2
    exit 1
fi
printf 'postgres_wrong_password: rejected\n'
docker compose exec -T redis sh -c 'export REDISCLI_AUTH="$(cat /run/secrets/redis_password)"; redis-cli ping' | grep -qx PONG
docker compose exec -T redis redis-cli ping | grep -q NOAUTH
printf 'redis_auth: authenticated PING passed; unauthenticated PING rejected\n'
docker compose exec -T rabbitmq rabbitmq-diagnostics -q check_running
printf 'user = "labsphere_admin:%s"\n' "$(cat /srv/labsphere/config/secrets/rabbitmq_admin_password)" | curl --config - -fsS http://127.0.0.1:15672/api/overview -o /dev/null
printf 'rabbitmq_admin_api: authenticated request passed\n'
curl -fsS http://127.0.0.1:8081/realms/cac/.well-known/openid-configuration | grep -q 'http://localhost:8081/realms/cac'
role_count=$(docker compose exec -T postgres psql -U postgres -d keycloak -Atc "SELECT count(*) FROM keycloak_role WHERE realm_id = (SELECT id FROM realm WHERE name='cac') AND name IN ('DIRECTEUR','QUALITE','RESPONSABLE_POLE','TECHNICIEN','UTILISATEUR');")
[[ $role_count == 5 ]]
pkce=$(docker compose exec -T postgres psql -U postgres -d keycloak -Atc "SELECT value FROM client_attributes WHERE client_id=(SELECT id FROM client WHERE client_id='labsphere-frontend-dev') AND name='pkce.code.challenge.method';")
[[ $pkce == S256 ]]
printf 'realm_role_count=%s pkce=%s\n' "$role_count" "$pkce"
printf 'keycloak_oidc: discovery and issuer passed\n'
for service in postgres redis; do
    id=$(docker compose ps -q "$service")
    [[ $(docker inspect --format '{{len .HostConfig.PortBindings}}' "$id") == 0 ]]
done
printf 'postgres_redis: no host port bindings\n'
for path in /srv/labsphere /var/lib/docker /var/lib/containerd; do
    mountpoint -q "$path"
    findmnt -no SOURCE,FSTYPE,TARGET --target "$path"
done
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}'
printf 'VERIFICATION_PASSED\n'
