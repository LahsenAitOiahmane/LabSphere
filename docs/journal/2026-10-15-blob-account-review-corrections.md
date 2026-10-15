# Azure Blob account pre-creation review

Date: 2026-10-15 (Africa/Casablanca).
Status: review complete; four corrections required before user creation.

## Evidence and task

The user pasted the Azure Storage account Review + create configuration for
stlabspheredev01 in rg-labsphere-dev, East US, Azure subscription 1. This is a
user-supplied wizard snapshot, not evidence that the account has been deployed.
Compared its values against ADR-002 and docs/azure/blob-storage-setup.md.

## Required configuration changes (not yet executed)

| Setting | Reported value | Required value |
|---|---|---|
| Allow storage account key access | Enabled | Disabled |
| Default to Microsoft Entra authorization in Azure portal | Disabled | Enabled |
| Public network access scope | All networks | Selected virtual networks and IP addresses |
| Blob versioning | Disabled | Enabled |

Keep public network access enabled with a selected-network scope for the chosen
service-endpoint design. Do not switch to completely Disabled without a working
private endpoint. Add the actual VM subnet (reported vnet-eastus-1/snet-eastus-1),
enable its Microsoft.Storage service endpoint, and add the user's current public
IPv4 temporarily for browser data operations. Network allowance never replaces
the required Entra data role. No VM inbound storage port is needed.

The Entra portal default changes authentication preference; it does not grant a
data role. After creation, create private documents container and assign Storage
Blob Data Contributor to the VM's managed identity at that container scope.
The human administrator may also need an appropriate data role for portal data
operations. Do not re-enable account keys to solve an authorization failure.

## Settings accepted in the snapshot

StorageV2/general-purpose Standard, LRS, Hot, East US and the chosen name/group;
hierarchical namespace, SFTP, NFS and cross-tenant replication disabled; HTTPS
required; anonymous access disabled; minimum TLS 1.2; seven-day blob/container
soft delete; point-in-time restore/change feed/version-level immutability disabled;
Microsoft-managed encryption keys. SMB-specific settings are not part of this
Blob-only workload and require no change for this step. Copy scope preview is
not needed for the initial application setup.

## Commands run, changes and validation

No Azure CLI, SSH, resource creation, credential retrieval or live mutation was
performed for this review. tools.apply_patch created only this new journal.
The configuration review uses the user's supplied snapshot and official Azure
guidance already checked in this session. git diff --check and file existence
validation were run after writing the journal. No commit/push/PR was created.

Actual provisioning, network/RBAC verification and test-blob operations remain
pending. Do not describe the account or private container as created yet.

## Cost and rollback

Review and documentation add no Azure charge. The account will be usage-priced
for LRS/Hot in East US, including retained versions, soft-deleted objects, requests
and applicable egress. Enabling versioning retains additional billable data.
No fixed price or free-tier eligibility was verified for this storage account.

No rollback is required because no cloud change occurred. The user can edit the
wizard before creating. Once documents exist, never delete the account or versions
as a routine troubleshooting step. Next: apply the four corrections, review/create,
then configure private container and scoped identity access.

## References

- [Azure account creation](https://learn.microsoft.com/en-us/azure/storage/common/storage-account-create)
- [Virtual-network rules](https://learn.microsoft.com/en-us/azure/storage/common/storage-network-security-virtual-networks)
- [Blob data roles](https://learn.microsoft.com/en-us/azure/storage/blobs/assign-azure-role-data-access)
- [Versioning](https://learn.microsoft.com/en-us/azure/storage/blobs/versioning-overview)
