#!/bin/bash
set -Eeuo pipefail
ELASTIC_PASSWORD="$(cat /run/secrets/elastic_password)"
export ELASTIC_PASSWORD
exec /usr/local/bin/docker-entrypoint.sh eswrapper
