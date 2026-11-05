#!/bin/bash
set -Eeuo pipefail
export KC_DB_PASSWORD="$(cat /run/secrets/keycloak_db_password)"
export KC_BOOTSTRAP_ADMIN_PASSWORD="$(cat /run/secrets/keycloak_admin_password)"
# Laptop defaults stay local. Azure's reviewed override opts into server mode.
case ${LABSPHERE_KEYCLOAK_MODE:-development} in
  development) exec /opt/keycloak/bin/kc.sh start-dev --import-realm ;;
  production) exec /opt/keycloak/bin/kc.sh start --import-realm ;;
  *) printf 'Unknown Keycloak server mode\n' >&2; exit 1 ;;
esac
