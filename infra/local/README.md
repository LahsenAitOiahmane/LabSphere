# Laptop development dependencies

This is the **local-only** entry point for developers. It does not use SSH,
Azure credentials, `/srv/labsphere`, live VM secrets or production data. The
[VM operator stack](../compose/README.md) stays separate and unchanged at runtime.

The four dependencies are PostgreSQL16, RabbitMQ, Redis and Keycloak. Azure Blob
remains the approved document-storage backend; this setup does not install MinIO,
pretend a local directory is Blob, or implement the document-service adapter.

## Prerequisites

- Python3.12+; no Python packages need installing.
- A running **local Linux-container** Docker engine and Compose plugin supporting
  `up --wait` and `config --format json`. On Windows use Docker Desktop's Linux
  engine, not Windows containers. The helper never starts or reconfigures Docker.
- Allow room for four images and several GiB of RAM. Container limits total about
  4.75GiB, excluding the engine, Java services and frontend; this is not a measured
  whole-application capacity claim. Running all seven Java apps is optional.
- For application source work: Java21 and Node>=22.12, matching the root README.

From the repository root, Windows PowerShell:

```powershell
py -3 infra/local/dev.py doctor
py -3 infra/local/dev.py up
```

Linux/macOS use `python3` instead of `py -3`. `doctor` reports local Java/Node
versions and checks the local engine; it does not install tools or validate every
application runtime combination. `up` initializes missing credentials, validates
configuration, starts dependencies, waits up to420 seconds for health and performs
functional checks. Image download can take longer on the first run.

Success ends with `LOCAL_VERIFICATION_PASSED`. Failed checks exit nonzero; a
configuration-only pass is not evidence that containers started. Do not consider
SCRUM-69 accepted until actual startup evidence and owner review are recorded.

## Endpoints and local credentials

| Dependency | Default host endpoint | Local identity |
|---|---|---|
| PostgreSQL | 127.0.0.1:15432, database cac | svc_equipment and equivalent per-service roles |
| Redis | 127.0.0.1:16379 | password authentication |
| RabbitMQ AMQP | 127.0.0.1:15673, vhost labsphere | labsphere_admin; not the guest user |
| RabbitMQ administration | http://localhost:15672 | labsphere_admin |
| Keycloak administration | http://localhost:8081/admin/ | local-admin, this laptop only |
| OIDC realm | http://localhost:8081/realms/cac | five roles and existing PKCE SPA client |

Credentials are generated randomly per Compose project in
`.labsphere-local/labsphere-local/secrets/`, ignored by Git. If you need a GUI
admin password, inspect the corresponding local file privately in your editor;
do not paste it into chats, PRs, logs or tickets. The helper never displays it.
Do not reuse these development accounts/passwords on Azure or load real lab data.
No application user, sample laboratory record or production login is created.

Compose secrets are file mounts, **not a vault**. POSIX parent directories are0700
and granted secret files0444 so non-root image processes can read their specific
mounts. The private parents protect other ordinary host users. Windows uses an
exact current-owner DACL for directories/files, without elevation or audit grants.
Docker/host administrators can still access runtime secrets and data.

Re-running `init`/`up` preserves valid existing credentials. **Do not delete the
local secrets directory while keeping database volumes**, and do not edit a
password file expecting it to rotate an existing database account. Invalid or
unexpected files fail closed rather than being overwritten/deleted automatically.

## Configuration and lifecycle

Optional non-secret port overrides: copy `.env.example` to `infra/local/.env` and
edit only its five numeric settings. Ports must be distinct and1024..65535; the
host binding remains127.0.0.1. Environment variables with those exact names take
precedence. Changing Keycloak's port also requires setting the application's
OIDC issuer to the matching localhost URL. The frontend redirect remains5173.

```powershell
py -3 infra/local/dev.py init       # generate missing local secrets only
py -3 infra/local/dev.py config     # validate safely; no running engine needed
py -3 infra/local/dev.py status
py -3 infra/local/dev.py verify
py -3 infra/local/dev.py down       # remove this project's containers/network only
py -3 infra/local/dev.py up         # reuse the SAME database volumes and credentials
```

The default project is `labsphere-local`. For a second isolated dataset use
`py -3 infra/local/dev.py --project labsphere-local-experiment up` (option before
command), after stopping the first project's ports or assigning distinct overrides.
Credentials/volumes/networks are project-specific. The helper rejects VM/arbitrary
project names, remote SSH/TCP Docker endpoints, existing unlabelled project
resources, public bindings, shared/external resources and unexpected writable
host mounts. It pins an explicitly inspected local Docker context for commands.
A local Docker socket forwarded elsewhere is still an administrator's trust
decision; endpoint validation is not isolation from a malicious Docker admin.

There is no delete-volume, prune, global stop, force-reset or password-rotation
command. To test a fresh database, use a new local project name while preserving
the old data. Any eventual volume removal requires a separate explicit decision,
backup/inspection and exact resource identification; never use a global prune.

## Starting the current application sources

Dependencies are not the application. In another PowerShell terminal:

```powershell
.\mvnw.cmd -B -ntp verify
java -jar backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar
```

With default ports the issuer already matches local Keycloak. Health should be
available at http://localhost:8082/actuator/health. The executable is a secured
skeleton, not equipment CRUD. Database adapters/migrations are not yet wired to
the published local PostgreSQL endpoint; use each service's own DB identity when
implementing them. Never use the PostgreSQL superuser in application code.

In another terminal:

```powershell
Set-Location frontend
npm.cmd ci --ignore-scripts
npm.cmd run dev
```

Open http://localhost:5173. On Linux/macOS use `bash ./mvnw` and `npm`. The current
frontend intentionally says API/OIDC integration is pending. Discovery/PKCE setup
and mock JWT tests do not prove real SPA login, audience mapping, gateway routing,
Blob access or business authorization; those have separate implementation tasks.

## Troubleshooting and validation boundaries

- Engine unavailable: start a local Linux engine yourself; no daemon/service change
  is made by the helper. `config` can still validate source without the daemon.
- Slow first image download: the Compose startup command has a15-minute overall
  limit, including downloads. A timeout is not success. Check engine/connectivity
  and `status`, then retry the same project's `up` with its existing credentials
  and cached images. Do not delete volumes, rotate passwords or weaken checks.
- Port conflict: change the documented local override, never kill unknown listeners
  or expose a dependency publicly. Check SSH tunnel conflicts on8081/15672.
- Existing resource rejected: inspect its identity privately or choose another
  local project name; the helper refuses to commandeer another stack.
- Unhealthy startup: use `status`. Privately inspect this project's Compose logs
  if needed; logs can contain sensitive operational data, so do not upload them
  indiscriminately. No container logs or secret values are uploaded by this CI.
- A failed initial init/SQL import is not fixed by deleting an existing live
  volume. Preserve it, inspect the error privately, and test a new local project.
- Windows permissions: the helper changes only its repository-local runtime
  cache. It persists DACL-only settings through .NET; it never enables security
  privileges, changes SSH keys or modifies the workspace root ACL.

CI's Platform safety check tests helper safeguards, starts all four dependencies
from empty project volumes, runs positive/negative auth and isolation checks,
then performs down/up and verifies again with retained data. A CI-only synthetic database row and
in-memory credential fingerprints prove actual data/credential persistence, not
merely recreation of an empty schema. The probe refuses normal laptop project
names and execution outside GitHub CI. It never drops a schema or overwrites
existing probe data. Cleanup removes only
that unique CI project's containers/network; volumes disappear with the disposable
runner, not by pruning the developer's machine. Images match the VM's pinned image
digests, while ports/secrets/resource names are separate. No VM deployment occurs.

Recorded runtime results/OS limitations are in the task journal. Linux CI and an
actual Windows Docker Desktop Linux-engine startup passed; the Windows first
download needed a same-project retry after the overall timeout. This is not a
macOS/ARM runtime claim. Teammates should reproduce the documented commands with
the accepted baseline and their own local engine.
