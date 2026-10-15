#!/usr/bin/env bash
# Called once by the official image, as postgres, only on an empty data volume.
set -Eeuo pipefail

# Read only hex-generated credentials; never echo credentials or SQL statements.
load_secret() {
    local value
    value=$(cat "/run/secrets/$1")
    [[ $value =~ ^[0-9a-f]{64}$ ]] || { echo 'Invalid generated credential format' >&2; exit 1; }
    printf '%s' "$value"
}

keycloak_password=$(load_secret keycloak_db_password)
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE ROLE keycloak LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '$keycloak_password';
CREATE DATABASE keycloak OWNER keycloak;
REVOKE ALL ON DATABASE keycloak FROM PUBLIC;
GRANT CONNECT ON DATABASE keycloak TO keycloak;
REVOKE ALL ON DATABASE cac FROM PUBLIC;
SQL
unset keycloak_password

for service in equipment maintenance calibration stock document notification; do
    service_password=$(load_secret "${service}_db_password")
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname cac <<SQL
CREATE ROLE svc_${service} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '$service_password';
GRANT CONNECT ON DATABASE cac TO svc_${service};
CREATE SCHEMA ${service} AUTHORIZATION svc_${service};
ALTER ROLE svc_${service} IN DATABASE cac SET search_path = ${service}, pg_catalog;
SQL
    unset service_password
done

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname cac <<'SQL'
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA audit AUTHORIZATION postgres;
-- Domain tables and the append-only audit writer are owned by later Flyway migrations.
-- Do not grant general cross-schema access here.
SQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname keycloak <<'SQL'
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO keycloak;
SQL
