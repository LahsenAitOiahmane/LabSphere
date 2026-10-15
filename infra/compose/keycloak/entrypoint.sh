#!/bin/bash
set -Eeuo pipefail
export KC_DB_PASSWORD="$(cat /run/secrets/keycloak_db_password)"
export KC_BOOTSTRAP_ADMIN_PASSWORD="$(cat /run/secrets/keycloak_admin_password)"
# Development only, available through host loopback + SSH tunnel.
exec /opt/keycloak/bin/kc.sh start-dev --import-realm
