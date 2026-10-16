#!/bin/sh
set -eu
password=$(cat /run/secrets/redis_password)
umask 077
printf 'bind 0.0.0.0\nprotected-mode yes\nport 6379\nrequirepass %s\nmaxmemory 192mb\nmaxmemory-policy allkeys-lru\nsave ""\nappendonly no\n' "$password" > /tmp/labsphere-redis.conf
unset password
chown redis:redis /tmp/labsphere-redis.conf
exec /usr/local/bin/docker-entrypoint.sh redis-server /tmp/labsphere-redis.conf
