# Private development dependencies

VM operator guide only. Developers on laptops should use
[the separate local setup](../local/README.md), not root-owned VM secret paths.

PostgreSQL, RabbitMQ, Redis and Keycloak for vm-labsphere-dev-01. This is a
development stack, not a publicly exposed production configuration.
Images are pinned by digest. No real application data should be loaded until
backup/restore and identity administration have been configured.

## Server paths

- Compose/config: /srv/labsphere/deploy/dependencies
- Secrets: /srv/labsphere/config/secrets (root-only directory)
- PostgreSQL/RabbitMQ: named volumes under /var/lib/docker on the managed disk
- Redis: disposable authenticated cache, no persistence
- Documents: Azure Blob Storage provisioned by the owner and VM identity access
  smoke-tested; business document-service adapter remains pending (see ADR-002)

The repository's infra/scripts/deploy-dev-dependencies.sh generates missing
64-character hex credentials once, validates configuration, pulls pinned images
and waits for health. It must run as root on the prepared VM. It is separate from
the first-use disk bootstrap and never formats a disk.

## View health

```bash
cd /srv/labsphere/deploy/dependencies
sudo docker compose ps
sudo docker compose logs --tail=50 postgres rabbitmq redis keycloak
```

## Access from Windows through SSH

Run in a separate PowerShell window and keep it open:

```powershell
ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -i "$env:USERPROFILE\Downloads\vm-labsphere-dev-01_key.pem" -L 8081:127.0.0.1:8081 -L 15672:127.0.0.1:15672 azureuser@172.208.106.244
```

Open http://localhost:8081/admin/ for Keycloak and http://localhost:15672 for
RabbitMQ. All published ports are bound to host loopback; no Azure inbound rule
for these ports should be added. PostgreSQL and Redis have no host port bindings;
use compose exec for administration. A separate reviewed development overlay can
add local database access later if required.

The VM's permanent Keycloak administrator is now `lahsen-admin`; OTP presence and
removal of the temporary `bootstrap-admin` were verified in the handover journal.
The retained bootstrap-password file is not the permanent account's password.
RabbitMQ's operator username remains `labsphere_admin`. Use the owner's approved
private operator access; never copy VM passwords into laptop configuration or
paste credentials into chats, tickets, logs or commits. The local-only Keycloak
administrator is a different account/dataset, documented in infra/local.

Realm `cac` contains DIRECTEUR, QUALITE, RESPONSABLE_POLE, TECHNICIEN and
UTILISATEUR. The local SPA client `labsphere-frontend-dev` requires PKCE and uses
http://localhost:5173. There are no test application users. Production requires
HTTPS/strict issuer/client configuration, MFA policy and a separate environment.

## Stop, start and preserve data

```bash
cd /srv/labsphere/deploy/dependencies
sudo docker compose stop
sudo docker compose up -d --wait --wait-timeout 360
```

Compose down without -v removes containers/network but preserves named volumes.
Never use `down -v` or volume prune for recovery. PostgreSQL init scripts and
Keycloak imports apply only on initial empty state; editing their files does not
migrate live data. Use Flyway, Keycloak administration and explicit credential
rotation for later changes. The secrets directory must be backed up securely.

The VM auto-shuts down at 23:00 Morocco time. Services configured with
unless-stopped restart when Docker starts, unless explicitly stopped beforehand.
