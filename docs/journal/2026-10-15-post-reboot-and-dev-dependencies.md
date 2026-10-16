# Post-reboot verification and development dependencies

Date: 2026-10-15 (Africa/Casablanca). Status: post-reboot checks passed;
four-service development stack deployed and verified. Azure Blob decision
recorded; the storage account is not provisioned.

## User-reported commands

```bash
findmnt /srv/labsphere
sudo systemctl is-active docker containerd
sudo docker compose version
```

Results: /dev/sdc1 mounted ext4 at /srv/labsphere; both daemons active;
Compose v5.6.0. This confirms the user's reboot completed successfully.

## Assistant read-only verification

Commands over existing SSH: hostname, uptime, per-path findmnt for /srv/labsphere,
/var/lib/docker and /var/lib/containerd; docker ps -a; compose version; free -h;
df -h; test /var/run/reboot-required; ss -lntp. Results: reboot about 5 minutes
before the check, all persistent/bind mounts present, no containers yet, about
14 GiB RAM available, about 120 GiB free data space, reboot-required file absent.
Only SSH and local DNS listeners were visible on the host.

## Changes and rationale

Added infra/compose/compose.yaml and small credential entrypoints, PostgreSQL
initialization, Keycloak realm import, and a VM deployment script. PostgreSQL 16,
RabbitMQ 4, Redis 8 and Keycloak 26 images are pinned by registry index digest;
digest inspection confirmed linux/amd64 variants. Source credentials are generated
on the VM, not in the repository or conversation. The .gitignore protects local
runtime secrets, .env files and private keys. No default/shared application
password or test account is created.

PostgreSQL owns cac plus a separate keycloak database, with six service-schema
owners, an audit schema, SCRAM auth and no PUBLIC database/schema permissions.
Flyway domain tables, application service identities in RabbitMQ, and the final
audit writer are future steps. Redis is disposable cache with authentication and
bounded memory. RabbitMQ persists its hostname and state. Keycloak imports cac,
the five specified roles and a local-only PKCE SPA client. Temporary bootstrap
admin must be replaced by a permanent administrator before real use.

Every published endpoint binds only to 127.0.0.1. PostgreSQL and Redis have no
published ports. The data network is internal; Keycloak/RabbitMQ additionally
join an admin bridge to support loopback publishing. That bridge also permits
outbound networking for those two services. SSH tunnels provide access.
Keycloak start-dev is only
for this private development stack; TLS, production mode, MFA enforcement and
production client/issuer configuration remain pending. No internet service
ports or NSG rules are changed.

Compose secrets are read-only file mounts, not an encrypted secrets vault.
The host secrets directory is root:root mode 0700. Individual files are mode
0444 so the containers' non-root processes can read their granted bind mounts;
other host users cannot traverse the parent directory. A privileged Docker/host
administrator can still access secrets. Values are never printed by deployment.

The user selected Azure Blob Storage instead of an S3-compatible service in the
clarification answer. This changes document-service's object-store adapter;
MinIO is omitted. The MinIO community repo is archived/unmaintained, confirmed
from its upstream repository. No Azure storage account, role assignment or paid
resource is created in this task. Managed identity is the planned Blob auth method.

## Commands and purpose

- docker buildx imagetools inspect: resolve current registry digests/platforms.
- bash -n: check shell syntax before execution.
- scp: transfer the versioned infra folder to a VM staging directory.
- sudo bash deploy-dev-dependencies.sh: generate missing secrets once, copy config,
  validate Compose, pull pinned images and wait for healthy services.
- docker compose config --quiet: validate config without printing secrets.
- docker compose ps, SQL checks, Redis/RabbitMQ probes and OIDC discovery:
  validate function and boundary controls after startup.

The initial bootstrap script is NOT rerun: it is a first-use disk initialization
tool and must refuse this now-populated host.

## Cost impact

No new Azure SKU. Existing VM remains USD 0.192/hour from the portal quote; disk/IP
and other charges remain separate. Containers share that VM, using its persistent
disk and RAM. Registry downloads use network/storage. Blob Storage cost will be
estimated during its separate provisioning step; this task creates no account.

## Rollback and next steps

Stop with `sudo docker compose stop` from /srv/labsphere/deploy/dependencies.
Removing containers with compose down preserves named volumes unless -v is used.
Never use down -v, volume prune or rerun initdb to fix a startup issue. Back up
PostgreSQL before schema/image changes. Secrets persist separately and must be
retained for recovery; changing a file alone does not rotate a database password.

Initial deployment brought all four containers healthy, but the final loopback
HTTP probe failed. Docker inspect showed configured port bindings but null active
bindings on the internal-only network. Fix: PostgreSQL/Redis remain internal with
no host ports; RabbitMQ/Keycloak join a separate admin bridge and publish only
their admin HTTP endpoints on 127.0.0.1. No daemon firewall setting was weakened.
This also exercises safe PostgreSQL/RabbitMQ container recreation with existing
volumes; no init data or credential is deleted.

## Final execution and results

Staging directory created by `mktemp -d`:
`/tmp/labsphere-dependencies-20261015.UznNaW`. scp transferred infra/compose and
the deploy/verify scripts. `bash -n` passed for all five entrypoint/deploy shell
files and the verification script. First deployment exit 1 was the loopback
probe issue above; corrected second deployment exited 0 with
DEPENDENCIES_HEALTHY. Verification exited 0 with VERIFICATION_PASSED.

Executed on the VM:

```bash
sudo bash /tmp/labsphere-dependencies-20261015.UznNaW/scripts/deploy-dev-dependencies.sh
sudo bash /tmp/labsphere-dependencies-20261015.UznNaW/scripts/verify-dev-dependencies.sh
```

Versions and immutable registry index digests:

| Service | Observed version | Digest |
|---|---|---|
| PostgreSQL | 16.15-bookworm | sha256:0ea6700a3b4f0ae6ce746519073558aed4d88a79d8d07622a9a644946c7319c4 |
| RabbitMQ | 4.3.6-management (image metadata) | sha256:8d0592c8f13b9ca76d844aa269f54461503223f36d0bf955859608d78baaf8fb |
| Redis | 8.10.2-alpine (image metadata) | sha256:3811787313eba226a2ef38658c6ccb91cd5e110edc89c37767de373120a0e5a0 |
| Keycloak | 26.8.0 | sha256:27b3230fbabb8c9ff3c66c864cf09dcd8a41aca82e5100679d109ef0eeb05741 |

All four report healthy. Six service DB roles have no superuser/create-db/create-
role rights. Six domain schemas plus audit exist. Equipment's role cannot use
stock's schema or connect to the identity database. Its correct password works;
an intentionally invalid password is rejected over TCP. Redis accepts an
authenticated PING and rejects an unauthenticated one. RabbitMQ reports running
and an authenticated GET /api/overview succeeds. OIDC discovery responds with
http://localhost:8081/realms/cac, all five required roles exist, and the SPA's
PKCE method is S256. PostgreSQL/Redis have zero host port bindings. Docker's
active bindings for Keycloak/RabbitMQ are only 127.0.0.1:8081 and :15672.

The corrected network update recreated all four containers while retaining the
named volumes. PostgreSQL schemas and Keycloak realm survived recreation; Redis
remains intentionally disposable. All three managed-disk mounts still verify.
Approximate idle memory at verification: Keycloak 489 MiB, PostgreSQL 40 MiB,
RabbitMQ 110 MiB and Redis 6 MiB (a snapshot, not load-test capacity evidence).

Added infra/compose/README.md with stop/start/tunnel and private credential
retrieval instructions. Added ADR-002, documenting the accepted Azure/Blob
decision and superseding older OCI/MinIO proposals. No secret values were copied
to local files, journal or chat. Local .gitignore ignores key and env patterns;
.gitattributes enforces LF for Linux scripts/config after Git reported an LF-to-
CRLF warning on Windows. git check-ignore and whitespace/JSON checks were run
before handoff. No commit,
push, PR, public ingress change or additional Azure resource was created.

Next: user opens the SSH tunnel, signs into Keycloak and replaces its temporary
administrator. Then configure backups/budgets, provision Azure Blob Storage with
the selected network/identity design, and scaffold the first service and CI.

## References

- [PostgreSQL official image](https://hub.docker.com/_/postgres)
- [RabbitMQ configuration](https://www.rabbitmq.com/docs/configure)
- [Keycloak containers](https://www.keycloak.org/server/containers)
- [Compose secrets](https://docs.docker.com/compose/how-tos/use-secrets/)
- [MinIO status](https://github.com/minio/minio)
