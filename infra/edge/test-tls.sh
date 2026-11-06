#!/usr/bin/env bash
# Disposable self-signed fixture is ONLY for syntax testing, never served publicly.
set -Eeuo pipefail
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
fixture=$(mktemp -d /tmp/labsphere-tls-fixture.XXXXXXXX)
cleanup() {
  rm -f -- "$fixture/fullchain.pem" "$fixture/privkey.pem"
  rmdir -- "$fixture"
}
trap cleanup EXIT
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=syntax-test.invalid \
  -keyout "$fixture/privkey.pem" -out "$fixture/fullchain.pem" 2>/dev/null
# Only disposable test material. Non-root nginx must be able to read it.
chmod 0755 "$fixture"
chmod 0644 "$fixture/fullchain.pem" "$fixture/privkey.pem"
docker run --rm --network none --user 101:101 --cap-drop ALL --security-opt no-new-privileges:true \
  --read-only --tmpfs /var/cache/nginx:size=16m,mode=1777 --tmpfs /var/run:size=1m,mode=1777 \
  --tmpfs /var/log/nginx:size=4m,mode=1777 \
  --mount type=bind,src="$source_dir/labsphere-https.conf",dst=/etc/nginx/conf.d/default.conf,readonly \
  --mount type=bind,src="$fixture",dst=/etc/letsencrypt/live/172.208.106.244,readonly \
  --entrypoint nginx \
  nginx:stable-alpine@sha256:ed84151ed2d47ef93c0939eb9b9754c6990db6092cd2081e11988a47a83d47ea -t
