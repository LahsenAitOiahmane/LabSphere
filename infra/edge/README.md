# HTTPS development edge and public service register

Development address: **https://172.208.106.244/**. HTTP redirects308 to the fixed
HTTPS address, except the ACME challenge directory. The certificate covers the IP
itself; paid DNS is not required. This is not production or completed user login.

## Boundaries

- Host Nginx80/443; TLS1.2/1.3, session tickets disabled, nosniff, frame denial,
  referrer policy, request/time limits and environment label.
- `/` -> loopback frontend8088; `/api/` -> JWT-protected gateway8080, path preserved.
  Forwarded client headers are replaced, not blindly appended.
- `/health` is a frontend route; `/health/status` serves only a sanitized JSON file.
  No caller input can choose a service, URL or command.
- Raw Actuator, metrics, admin, realms, Swagger and API-doc prefixes return404.
  The reviewed `/auth` allowlist exposes only cac browser login/protocol/discovery
  and static resources; master/admin/management remain blocked. Non-secret
  `/auth-config.json` is operator-owned and not cached. See the
  [Azure identity preparation](../identity/README.md) for MFA setup, private
  administration, dependencies override and rollback.
  No Keycloak/RabbitMQ admin proxy or direct domain-service/data ingress. Keep
  host bindings on127.0.0.1. Database/Redis/AMQP are not host-published.
- SSH22 is a separate operator interface: the supplied NSG screenshot still has
  sourceAny. Restrict safely under119; never close operator access blindly.
  Management-plane/effective NSG state was not independently retrieved here.

Both HTTPS-template listeners use `labsphere_public` access logging: client IP,
timestamp, method, `$uri` path, protocol, status and response bytes. Query strings,
Referer, cookies and Authorization are omitted because browser OIDC callback and
logout URLs can contain sensitive parameters. Do not restore Ubuntu's combined
format on these listeners. The active development edge was updated and a
non-secret query probe verified omission on 2026-11-05; legacy credential parameter
values were redacted without exporting a raw copy. This is access-log protection,
not a claim that arbitrary application/error logging is safe. Details:
[account acceptance journal](../../docs/journal/2026-11-05-provision-development-accounts-rbac.md).

## Health design

`labsphere-health.timer` runs a root-owned fixed-list collector every30s. It asks
Docker only for Running/Health.Status of12 exact names, bounded3s per command;
no logs, environment, image IDs or probe output. Root-owned `/run/labsphere-health`
holds atomically replaced0644 `status.json`; nginx can read but not write. Systemd
has a read-only filesystem except that directory, AF_UNIX only, no new privileges
and no home access. Web containers never receive the Docker socket or root endpoint.

JSON: `checkedAt` UTC ISO8601 plus `services`, exactly12 `{id,status}` entries.
IDs: frontend, api-gateway, equipment, maintenance, calibration, stock, document,
notification, identity, database, messaging, cache. States only `up`, `down`,
`unknown`. Missing container/daemon, no probe or starting=unknown; stopped/unhealthy
=down; running+healthy=up. Adding a service requires BOTH fixed lists/tests updated.

French UI: accessible register table, text+symbols, refresh,8s request timeout,
30s polling,90s freshness rejection. Stale/invalid/partial/failed responses are
never green. JSON200 means the document was retrieved, not aggregate readiness.
Container health does NOT prove business workflows, migrations, external Azure
Blob availability or actual OIDC login. Public status intentionally has no detail.

## Reviewed operator installation

Runbook commands below are not claims a checkout was installed. Inspect exact
reviewed scripts before root execution. `install.sh` defaults to HTTP bootstrap;
after TLS use `--https` so a reinstall does not downgrade the edge.

```bash
sudo apt-get update
sudo apt-get install --no-install-recommends nginx
sudo install -d -o root -g root -m 0755 /var/lib/letsencrypt/.well-known/acme-challenge
sudo bash infra/edge/install.sh
sudo snap install --classic certbot
sudo /snap/bin/certbot --version
```

Certbot5.4+ required. Obtain owner's explicit Subscriber Agreement approval before
registering. Test staging first; never install its untrusted certificate publicly.

```bash
sudo /snap/bin/certbot certonly --non-interactive --agree-tos \
  --register-unsafely-without-email --preferred-profile shortlived \
  --webroot --webroot-path /var/lib/letsencrypt --ip-address 172.208.106.244 \
  --cert-name 172.208.106.244 --dry-run
# Repeat this approved command WITHOUT --dry-run for trusted issuance.
sudo bash infra/edge/install-health.sh
sudo bash infra/edge/install-renewal.sh
sudo bash infra/edge/install.sh --https
sudo nginx -t
sudo /snap/bin/certbot renew --dry-run --run-deploy-hooks --no-random-sleep-on-renew
sudo systemctl list-timers --all labsphere-health.timer labsphere-cert-renew.timer snap.certbot.renew.timer
```

IP certificates last about160h. Snap renewal is enabled; our additional persistent
six-hour/boot timer catches shutdown downtime and provides daytime checks, because
the generated snap schedule may fall when VM is off. Both renew only when due.
Deploy hook validates nginx before graceful reload. Keys/ACME accounts stay outside
Git in `/etc/letsencrypt`, never in builds/artifacts/journals. No email submitted.
No long-lived HSTS on this auto-shutdown IP-bound dev VM.

IP allocation mode is unverified. If IP changes, update reviewed config and obtain
a matching certificate. VM off longer than certificate validity needs SSH renewal
before browsers connect; never suppress certificate errors. Auto-shutdown unchanged.

## Validation, recovery and delivery

```bash
python3 -B -m unittest discover -s infra/edge -p 'test_*.py'
bash infra/edge/test-tls.sh
python3 -B infra/edge/check_public.py  # outside VM, normal system CA/IP validation
sudo systemctl status labsphere-health.timer labsphere-cert-renew.timer
sudo journalctl -u labsphere-health.service -u labsphere-cert-renew.service --since today
```

CI parses HTTP/TLS with pinned nonroot/no-network Nginx; self-signed syntax fixtures
are disposable, never served publicly. External probes assert HTTPS/assets,308,
fresh sanitized JSON, API401, admin404 and13 unreachable raw ports. Browser-check
the actual12 rows after owner merges the frontend PR and main deploys; SPA200 alone
does not prove the new page exists.

Installer refuses unexpected/symlink sites, backs up config root-only under
`/etc/nginx/labsphere-before.*`, validates before reload and restores on failure.
Inspect/restore a prior TLS config, `nginx -t`, then reload; do not silently
downgrade to HTTP. Stopping health timer makes UI unknown after90s. Keep renewal
while using TLS. No app volumes, credentials or blanket NSG resets in recovery.

Personal branch -> four required hosted CI jobs -> Lahsen alone merges main ->
successful exact-main push CI -> fixed root-owned VM pull controller -> VM
build/test/scan -> health-gated rollout/rollback. No privileged generic Actions
runner. Polling~2min plus builds is not instantaneous. Stable private ports mean
UI/backend changes appear through HTTPS without manual copying. Operator edge/
collector changes are separately reviewed/installed, not auto-root PR scripts.

Existing23:00 Morocco auto-shutdown stops website/builds. Let's Encrypt is free;
no paid domain/LB/VM/SKU/AKS/registry added. Existing compute/storage/IP/egress bill
continues; alerts are not a spending cap. Request limits are not WAF/DDoS service.
Monitor expiry, renewal failures, patches, disk, backups and private GitHub token.

References: [Let's Encrypt IP/Certbot guidance](https://letsencrypt.org/2026/03/11/shorter-certs-certbot),
[official Certbot installation](https://certbot.eff.org/instructions?ws=nginx&os=snap).
