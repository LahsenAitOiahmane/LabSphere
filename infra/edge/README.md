# Public development preview on the existing Azure VM

The application remains on private loopback ports. Ubuntu host Nginx exposes only
TCP80: `/` goes to frontend127.0.0.1:8088; `/api/` preserves the path to the JWT-
protected gateway127.0.0.1:8080. There is no route to Keycloak administration,
RabbitMQ management, databases or individual microservices. Diagnostic/admin
prefixes return404 rather than the SPA fallback. No generic Actions runner added.

## Developer delivery contract

Developer checks out only their branch (`sultan`, `mohamed`, `anas`), normally
merges latest `origin/main`, implements/tests and pushes that branch. Include the
real SCRUM issue key in commits/PR title. Open PR to `main`; owner Lahsen alone
accepts/merges after CI. Teammates never push main. Owner-authored PRs do not
require peer self-approval. Keep the four required checks/branch restrictions.

After accepted main push, hosted CI runs. The existing VM timer checks that exact
main SHA's successful push CI, builds/tests/scans all images on VM, deploys and
waits for health. The edge forwards to the stable loopback ports, so newly
deployed frontend/backend changes become available without copying static files
or restarting Nginx. A failed gate keeps the previous healthy release. Two-minute
polling plus build time is not instantaneous and may coalesce rapid merges.
VM23:00 Morocco auto-shutdown still stops availability until it is started again.

This ingress does not implement domain gateway routes, CRUD or SPA OIDC. Those
stay developer stories. Health200/API401 proves the boundary, not feature success.

## Installation (operator, reviewed files only)

```bash
sudo apt-get update
sudo apt-get install --no-install-recommends nginx
sudo bash /path/to/reviewed/infra/edge/install.sh
sudo nginx -t
sudo systemctl is-active nginx
curl -I http://127.0.0.1/
curl -i http://127.0.0.1/api/v1/not-implemented
curl -i http://127.0.0.1/actuator/health
```

Package installation uses the configured signed Ubuntu repositories. Inspect the
existing default site first. Installer refuses unexpected/symlink target content,
backs up existing LabSphere config privately and restores files if validation or
reload fails. It removes only the known stock default site's symlink, not its
underlying config. No Docker config, volumes or credentials touched.

Azure Portal: inspect VM NIC/subnet NSGs and permit **TCP80 only**, sourceInternet,
destination appropriate VM, unused priority (e.g.300), Allow-LabSphere-HTTP.
Both attached NSGs must allow it. Keep SSH source restrictions and do not expose
8080–8088/5432/6379/5672/15672. NSG changes require an authorized Azure management
session; SSH root does not grant Azure subscription management permission.
See [Microsoft NSG guidance](https://learn.microsoft.com/en-us/azure/virtual-network/tutorial-filter-network-traffic).

Browse `http://172.208.106.244/` explicitly, not HTTPS yet. Public IP may change;
verify current allocation before changing rules. HeaderX-LabSphere-Environment
must be dev; frontend content and built asset URLs must load; API request without
a token must401; `/actuator/health`, `/admin/`, `/realms/cac/` must404. Direct
backend/admin ports must remain inaccessible publicly. Repeat after accepted
main CI/deploy and compare VMcurrent.json/image revision to that main SHA.

## Security and cost limitations

**HTTP is only a non-sensitive development preview. Do not sign in, transmit JWTs,
passwords, real documents or personal data until trusted HTTPS is configured.**
No real production deployment, TLS certificate, public Keycloak or paid load
balancer is supplied by this change. Add a controlled hostname, trusted certificate,
HTTPS redirect and secure OIDC issuer/client configuration as a separately reviewed
task. Do not add HSTS on HTTP or suppress browser certificate errors.

Existing VM/disks/IP still bill; Nginx uses existing CPU/RAM/disk and public traffic
may incur egress. No new SKU/registry/paid scanner. Budget alerts are not a cap.
Ubuntu logrotate handles standard Nginx logs; monitor disk/spam and keep packages
patched. HTTP request limits are not a WAF or distributed denial-of-service service.

## Recovery

Installer prints a unique `/etc/nginx/labsphere-before.*` backup folder. Inspect it
before restoring its regular config file, recreate only the known default symlink
if needed, run `nginx -t` and reload. To remove this new edge without touching apps:
stop/disable Nginx (only if no other sites use it), remove only this dedicated site
file after backup, and remove only the HTTP NSG rule created for this task. Keep
all app/dependency volumes and the delivery timer. No blanket NSG/firewall reset.
