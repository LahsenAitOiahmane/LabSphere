#!/usr/bin/env bash
# Certbot deploy hook: only reload after the complete configuration validates.
set -Eeuo pipefail
/usr/sbin/nginx -t
/usr/bin/systemctl reload nginx
