# One container per microservice on the local workstation

Date: 2027-01-01. Branch: `anas`.

## Reason

Locally, the gateway and the six services ran as plain Java processes; only the four
dependencies were containers. Each service now has its own image and container.

## Change

- `backend/Dockerfile`: multi-stage; `MODULE` compiles and ships one service only.
  It replaces the former `JAR_FILE` argument, used only by the README example.
- `infra/local/compose.apps.yaml` and `infra/local/apps.py`: seven hardened containers in
  a separate Compose project, attached to the network created by `dev.py`.
- `start-all.ps1` / `stop-all.ps1`: containers by default; `-Java` keeps the old mode.
- `gateway_proof.py`: `--project` option.
- `docs/communication-microservices.md`: every REST call and RabbitMQ event, from the code.
- No Java code, database migration, Azure delivery file or CI workflow changed.

## Checked

- `infra/local` and `infra/delivery` unit suites pass; both PowerShell scripts parse.
- `apps.py up/status/down` run on a real Docker engine with **stand-in programs** instead
  of the services: 7 healthy containers, only 127.0.0.1:8080 published, each container
  reads only its own secrets, read-only root, name resolution between services.

## Not checked

Docker Hub and Maven Central were unreachable from the authoring environment. The real
images were **not built** and the real services were **not started** in containers.
Before merging, run on a workstation: `start-all.ps1`, then `npm.cmd run test:e2e:all`.

## Known gap, not changed here

`infra/delivery/delivery.py` gives no database secret to document-service or
notification-service, and no URL for them to the gateway. The retired Azure VM path
would need that before any new deployment.

## Rollback

Revert the commit, or start with `start-all.ps1 -Java`. Data volumes, secrets and the
documents folder are the same in both modes.
