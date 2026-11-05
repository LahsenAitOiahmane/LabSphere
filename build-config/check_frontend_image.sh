#!/usr/bin/env bash
# Disposable CI image test: no public ports, host mounts, credentials or dependencies.
set -Eeuo pipefail
task_container=''
cleanup() {
  if [[ $task_container =~ ^[a-f0-9]{64}$ ]]; then
    docker rm --force "$task_container" >/dev/null
  fi
}
trap cleanup EXIT
task_container=$(docker run --detach --network none --user 101:101 --cap-drop ALL \
  --security-opt no-new-privileges:true --read-only --tmpfs /tmp:size=16m,mode=1777 \
  labsphere/frontend:ci)
[[ $task_container =~ ^[a-f0-9]{64}$ ]] || { printf 'Unexpected disposable container ID\n' >&2; exit 1; }
task_health=$(docker exec "$task_container" curl --fail --silent --show-error \
  --retry 10 --retry-connrefused --retry-delay 1 --max-time 10 http://127.0.0.1:8080/healthz)
[[ $task_health == 'ok' ]] || { printf 'Frontend health check failed\n' >&2; exit 1; }
task_page=$(docker exec "$task_container" curl --fail --silent --show-error --max-time 10 \
  http://127.0.0.1:8080/)
[[ $task_page =~ src=\"(/assets/[A-Za-z0-9_-]+\.js)\" ]] || { printf 'Missing built JS asset\n' >&2; exit 1; }
task_script=${BASH_REMATCH[1]}
[[ $task_page =~ href=\"(/assets/[A-Za-z0-9_-]+\.css)\" ]] || { printf 'Missing built CSS asset\n' >&2; exit 1; }
task_style=${BASH_REMATCH[1]}
for task_asset in "$task_script" "$task_style"; do
  docker exec "$task_container" curl --fail --silent --show-error --max-time 10 \
    --output /dev/null "http://127.0.0.1:8080$task_asset"
done
printf 'FRONTEND_PRIVATE_RUNTIME_AND_ASSETS_OK\n'
