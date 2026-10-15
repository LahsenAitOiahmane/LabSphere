# ADR-002: Azure development hosting and Azure Blob Storage

Date: 2026-10-15. Status: accepted by user for development direction.

## Context

Earlier strategy documents proposed OCI and MinIO. The user selected Azure,
created vm-labsphere-dev-01 in East US, and then explicitly selected Azure Blob
Storage for LabSphere documents. These accepted choices supersede conflicting
OCI/MinIO recommendations in the earlier proposal documents; those sources are
retained as historical planning material until a full strategy refresh.

MinIO's upstream community repository is archived and marked unmaintained.
This reinforces the decision to avoid introducing that image into the new stack.

## Decision

- Azure VM + Compose is the current private development environment.
- Document-service uses Azure Blob Storage through an outbound storage port and
  Azure SDK adapter. No S3 assumption may leak into domain/application code.
- Use the VM's managed identity with a narrowly scoped Blob data role when an
  account is provisioned. No storage account keys in code or Compose.
- Intended dev account: StorageV2, Standard LRS, East US, Hot access tier, HTTPS,
  minimum TLS 1.2, anonymous blob access disabled and shared-key access disabled.
- Use private containers with unique immutable object names, SHA-256 metadata,
  content/type/size checks, explicit document versions and soft-delete/versioning
  policies selected before use. No long-term WORM retention is enabled without
  a separate policy decision.
- Define networking together with the VM subnet: a Blob service endpoint and
  subnet-restricted storage firewall is a development option; production private
  endpoints require a separate cost and network design. Do not leave broad
  public access merely to make initial connectivity work.
- Backup objects require separate recovery/retention design. Versioning and LRS
  alone do not provide independent off-host, cross-region backup.

## Provisioning boundary and cost at decision time

No storage account/container/RBAC assignment has been created by this task.
The Azure account/tenant is not authenticated in the available CLI tooling.
Future provisioning needs the actual subscription ID, subnet ID, VM identity
principal ID and a globally unique account name. Existing rg-labsphere-dev is
the intended development resource group.

Blob pricing depends on region, redundancy, bytes, requests, versions/soft-deleted
objects and egress. Credits may apply; do not assume free storage. This decision
adds no current Azure resource charge because provisioning has not occurred.

### Subsequent implementation status (2026-10-15)

The user subsequently provisioned stlabspheredev01/documents through Azure Portal
and reported assigning the VM's container-scoped Storage Blob Data Contributor
role. A VM-host managed-identity smoke test verified upload, hash-checked download,
version retrieval, anonymous denial and current-object deletion. Exact management-
plane configuration and IAM scope were not independently inventoried. One 150-byte
synthetic historical version remains recorded for separately authorized retention
cleanup; ordinary application access was not expanded to purge history. Blob
usage charges now apply according to consumption and subscription allowances.
See the [verification journal](../journal/2026-10-15-blob-managed-identity-verification.md).

## Consequences and validation

The production adapter uses Azure identity/Blob SDK, not MinIO endpoint variables.
Test upload, download, version retrieval, hash/content checks, authorization denial
and deletion/recovery against a dedicated non-production container. A portable
storage interface preserves the option for a future S3 adapter, but no dual-write
or migration implementation is authorized by this decision alone.

## References

- [User's implementation journal](../journal/2026-10-15-post-reboot-and-dev-dependencies.md)
- [Azure Blob overview](https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blobs-overview)
- [Blob managed-identity authorization](https://learn.microsoft.com/en-us/azure/storage/blobs/authorize-access-azure-active-directory)
- [Storage virtual-network rules](https://learn.microsoft.com/en-us/azure/storage/common/storage-network-security-virtual-networks)
- [MinIO repository status](https://github.com/minio/minio)
