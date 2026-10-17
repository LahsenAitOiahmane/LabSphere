# LabSphere strategy set

Status: proposed baseline, 14 October 2026.

Current-implementation note (17 October 2026): this folder is a target design,
not an inventory of installed features. Read the [root onboarding guide](../../README.md)
and [ADR-002 Azure/Blob](../adr/0002-azure-and-blob-storage.md) /
[ADR-003 Boot4/Java21](../adr/0003-spring-boot-4-java-21.md) first. Azure VM/Compose,
IP HTTPS and main-only VM build/delivery are implemented. OCI/MinIO/older Boot
choices are superseded; Kubernetes/ELK, additional frontend libraries and the
signed-tag production promotion described below remain proposed, not deployed.
Current operator commands are in infra/local, infra/delivery and infra/edge;
newer dated journal/Jira evidence supersedes older implementation-status claims.

1. [Pages and microservices](01-pages-and-microservices.md)
2. [Containers](02-container-strategy.md)
3. [Kubernetes](03-kubernetes-strategy.md)
4. [GitHub Actions and delivery](04-github-actions-and-delivery.md)
5. [Frontend design](05-frontend-design.md)
6. [Backend architecture](06-backend-architecture.md)
7. [Cloud provider decision](07-cloud-provider-strategy.md)
8. [Platform tools and observability](08-platform-tools-and-observability.md)

Binding baseline: French-first UI; five RBAC roles; six domain services plus gateway; Docker Compose first and Kubernetes after operational exit gates. Long-lived branches are `anas`, `lahsen`, `mohamed`, `sultan`, and `main`. Nobody pushes directly to `main`. A merge to `main` updates staging; a signed tag from the tested `main` commit promotes existing images to production.
