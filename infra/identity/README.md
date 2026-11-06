# Azure equipment environment preparation

For the LabSphere-branded native login, password-change and MFA screens, see
[login theme design, tests, installation and rollback](LOGIN-THEME.md).

This is operator configuration for the existing development VM, not a deployment
of PR31 or a replacement for its owner acceptance. Reviewed on 2026-11-05.

## Fixed environment and trust boundaries

- Browser origin https://172.208.106.244, identity base /auth, realm cac,
  dedicated **public** SPA client labsphere-frontend-azure, code flow/PKCE S256.
  No client secret, password grant, wildcard origin or service account on this
  browser client. Existing laptop client remains separate.
- Nginx serves non-secret /auth-config.json from
  /etc/labsphere-edge/frontend-auth.json, readable0644 with no-store/no-cache.
  Browser bundle stays unchanged. Only cac discovery/protocol/login and static
  resources proxy to loopback8081. Raw realms, master, admin, health/metrics and
  account-management routes remain404; proxy headers are overwritten.
- Keycloak uses server start with HTTP only behind TLS termination. Public
  hostname/context https://172.208.106.244/auth; management remains / on9000,
  unpublished. Trusted proxy sources are observed loopback/admin bridge gateway
  127.0.0.1,172.19.0.1. Installer refuses a changed bridge gateway.
- Existing lahsen-admin password and OTP remain required. No bootstrap recovery,
  temporary administrator, password reset, MFA removal or business/demo user is
  created by normal setup. The separate owner-invoked forgotten-password recovery
  below is an explicit exception for resetting that password. Client audience
  labsphere-api and multivalued pole_codes are mapped;
  only administrators may edit pole grants.

## Operator procedure

Review exact files and tests, confirm PR31 stays open, current release healthy and
delivery inactive. First run the existing backup/isolated-restore service and
require success. Installer requires a recent verified backup and preserved mounts.

```bash
sudo systemctl start labsphere-postgres-backup.service
sudo python3 -B /path/to/reviewed/infra/identity/install-azure.py
```

Installer pauses/resumes the previously active delivery timer, checks no active
delivery before and after pause, saves unique root-private file snapshots under
/srv/labsphere/config/identity/operator-before-*, validates the opt-in controller
profile and rendered current-image manifest, parses Nginx, restarts only Keycloak
through base compose **plus** azure-identity.override.json and reloads the edge.
It never applies the prepared application manifest, changes current.json or
deploys PR31. It attempts rollback of operator files/Keycloak on failure.

Run this final identity step in **your private interactive SSH terminal**:

```bash
sudo python3 -B /opt/labsphere-identity/configure_identity.py
```

Hidden prompts require the existing lahsen-admin password and current authenticator
code. Do not provide them in chat, arguments, Git, screenshots or captured tool
sessions. The loopback admin-cli authentication includes OTP; existing policies
remain. Tokens stay in process memory. The helper snapshots client/profile/realm
settings privately, applies/validates the dedicated public client, audience/pole
mappers and protected pole attribute, and writes a sanitized ready.json only after
success. Partial errors require inspection/retry, not a readiness claim. Do not
create a recovery administrator to bypass the prompt.

### Forgotten administrator password

If the owner forgot the existing password, use the separately reviewed helper
in the owner's private interactive SSH terminal:

```bash
# Operator builds the no-secret image and tests an unreachable database:
sudo python3 -B /opt/labsphere-identity/build-recovery-image.py
# Owner runs privately (actual password-reset action):
sudo python3 -B /opt/labsphere-identity/recover_admin.py
# After BOTH password-reset and temporary-client-removed success markers:
sudo python3 -B /opt/labsphere-identity/configure_identity.py
```

The owner chooses/repeats a new password at hidden prompts. Existing OTP is
retained and its count checked before/after. No new permanent admin or role change.
This uses Keycloak's documented bootstrap-admin service command while its server
is stopped: a uniquely named temporary recovery service client, random credential
through stdin/environment (never command arguments), loopback admin API to reset
only lahsen-admin's password, then deletion and independent absence verification
of that temporary client. Delivery timer is paused/resumed around the brief
Keycloak interruption. Recent verified backup and private TTY are required.
The recovery image is prebuilt with PostgreSQL/health/metrics and bootstrap runs
with --optimized, avoiding an implicit rebuild. The expected temporary client must
be observed in actual DB metadata before password reset; process exit0 alone is
insufficient. The build tool also proves the CLI returns failure against a dummy
unreachable DB in a network-none container with no real credentials. Only an
immutable root-configured image ID can override the one-off recovery container;
the live Keycloak server retains its original image/configuration.

Temporary recovery credentials are kept only in root-private
/srv/labsphere/config/identity/recovery-private.json until cleanup is verified;
normal success deletes that file. New human password is never stored by the
helper. A cleanup failure retains private state and blocks another recovery:
inspect privately and run `recover_admin.py --cleanup`; do not publish the file,
leave a recovery administrator active, remove OTP or reset unrelated accounts.
The helper is not automatically run by installation/CI/the chat agent. The owner's
invocation is the explicit password-reset action. Run normal configuration using
the new password and existing authenticator afterward. Public app users in cac
are separate from this master administrator.

For an explicit owner-authorized operator takeover when private manual recovery
is unavailable, root may run `recover_admin.py --operator-prepare`. This is never
invoked by delivery, a PR, CI or a public endpoint. It generates a random new
password, resets only existing lahsen-admin while retaining OTP, stores that
password root-private0600 at
`/srv/labsphere/config/identity/lahsen-admin-password`, configures the application
client/profile through the temporary recovery identity, then removes/verifies
that identity before publishing readiness. The owner can inspect the password
in their own SSH terminal; it is never printed to chat or command logs. Ordinary
administrator login continues to require OTP. This mode was explicitly requested
by the owner on November5 after forgotten-password/manual recovery failures.

For private administration, open an SSH tunnel from the laptop:

```bash
ssh -i /your/private/key.pem -L 18081:127.0.0.1:8081 azureuser@172.208.106.244
```

Open http://localhost:18081/auth/admin/master/console/. The helper preserves
master's private frontend URL http://localhost:18081/auth and the same private
admin hostname. This console and master login are never exposed at the public
edge. Browser admin login still requires its existing password/OTP. Do not open
port18081 or8081 in Azure. Application users belong to cac and must be provisioned
with appropriate real roles/poles separately; master administration is not a CAC
business account. No shared public demo credentials are prepared here.

## Delivery and database

Root-private /etc/labsphere-delivery/runtime.json opts in to the fixed
azure-equipment-v1 profile. Unknown/extra options, nonprivate/nonroot files or
symlinks fail closed. It sets public cac issuer and internal /auth JWK endpoint
for the seven backend containers, equipment PostgreSQL URL/user/configtree secret,
and gateway equipment-service upstream. The only added application secret mount
is equipment_db_password in equipment-service. Existing limits, users, loopback
ports, scans, main identity/CI gates and rollback are retained. No arbitrary URL,
command or secret value is accepted in this JSON.

Profile installation does not redeploy an unchanged main revision. A later owner
merge with successful exact-main push CI follows normal build/scan/health gates.
The installed operator controller is still not auto-replaced by repository source.
PR31's source manifest may contain equivalent DB settings; the operator profile
sets the actual Azure issuer and internal path after that base manifest is built.

SQL prerequisite: database cac, nonsuperuser svc_equipment, owned equipment schema,
USAGE/CREATE and no Keycloak CONNECT. Verify actual secret authentication without
logging its value and UID10001 read access to its readonly mount. V1 must target
the existing empty schema using the dedicated role; no live migration, seed, clean,
DROP or volume recreation before the accepted feature deployment. Preserve the
verified pre-migration backup and treat image rollback separately from DB recovery.

**Always include the override for future dependency recreation:**

```bash
sudo docker compose -f /srv/labsphere/deploy/dependencies/compose.yaml \
  -f /srv/labsphere/deploy/dependencies/azure-identity.override.json \
  up -d --no-deps --wait keycloak
```

Running base-only `up` would revert Keycloak's environment. Existing backup uses
base-only exec and does not recreate containers, so its behavior is unchanged.

## Validation and rollback

```bash
python3 -B -m unittest discover -s infra/identity -p 'test_*.py'
python3 -B -m unittest discover -s infra/delivery -p 'test_*.py'
python3 -B infra/identity/check_public.py
# After the private setup helper succeeds:
python3 -B infra/identity/check_public.py --client-ready
python3 -B infra/edge/check_public.py
```

These checks use normal trusted TLS, validate actual public discovery and header
spoof resistance, negative master/admin/management paths, no-secret runtime JSON,
and optionally the real PKCE login page/static resources. They do not authenticate
a human or prove equipment business workflows before the feature is accepted.
After owner merge, verify exact deployed SHA, all8 image scans/12healthy containers,
public login/refresh/logout, DB migrations and equipment CRUD/permissions/history.

For operator rollback, pause timer/wait inactive and inspect the exact snapshot
inventory. Restore only its listed files, use previous compose override if it
existed (base-only if it did not), verify Nginx then reload and resume previous
timer state. Identity REST changes have separate before-client-* snapshots;
restore them deliberately through private authenticated admin API, without
removing unrelated clients/profile fields or changing administrator credentials.
No automated live database restore. Keep snapshots/backup root-private.

No new Azure resources, registry, DNS/domain, load balancer, port, paid runner or
licence. Existing VM/storage/download costs continue. This remains a development
host, not a production SLA or business acceptance certification.

References: [Keycloak reverse proxy](https://www.keycloak.org/server/reverseproxy),
[hostname](https://www.keycloak.org/server/hostname),
[management paths](https://www.keycloak.org/server/management-interface).
[Supported admin recovery](https://www.keycloak.org/server/bootstrap-admin-recovery).
