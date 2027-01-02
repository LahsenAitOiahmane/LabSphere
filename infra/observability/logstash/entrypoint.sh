#!/bin/bash
set -Eeuo pipefail
LOGSTASH_ES_PASSWORD="$(cat /run/secrets/logstash_password)"
SIEM_DB_PASSWORD="$(cat /run/secrets/siem_db_password)"
export LOGSTASH_ES_PASSWORD SIEM_DB_PASSWORD
exec /usr/local/bin/docker-entrypoint
