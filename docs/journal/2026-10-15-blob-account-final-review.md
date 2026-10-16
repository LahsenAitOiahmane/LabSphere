# Azure Blob Storage account final wizard review

Date: 2026-10-15 (Africa/Casablanca).
Status: proposed account configuration accepted; actual deployment not verified.

## Evidence and purpose

User supplied a revised Review + create snapshot for stlabspheredev01 in
rg-labsphere-dev, East US, Azure subscription 1. Reviewed it against ADR-002,
docs/azure/blob-storage-setup.md and the prior correction journal. This review
does not establish that the account or container exists.

## Accepted configuration

- Standard performance, LRS redundancy, Hot access tier; Blob workload.
- Hierarchical namespace, SFTP, NFS and cross-tenant replication disabled.
- HTTPS required, minimum TLS 1.2, anonymous access disabled.
- Shared account-key access disabled; portal defaults to Entra authorization.
- Public endpoint restricted to selected networks: vnet-eastus-1/snet-eastus-1
  in rg-labsphere-dev under the same subscription.
- Seven-day blob and container soft delete; blob versioning enabled.
- Point-in-time restore, change feed and version-level immutability disabled.
- Microsoft-managed encryption keys. No additional encryption service enabled.

All four corrections from the preceding journal are reflected. The snapshot
does not explicitly show the subnet's Microsoft.Storage service-endpoint state
or a human administrator's temporary IP allowlist; verify those during access
testing. No need to allow all networks if a data operation returns 403.

## Commands, changes and validation

No Azure CLI, SSH, credentials, resource writes or IAM changes performed.
tools.apply_patch created this journal; git diff --check and a file existence
check were run. Validation is a comparison of user-supplied settings, not a
live Azure inventory check. No commit/push/PR created.

## User's next operations (pending)

1. Create the account and wait for deployment success.
2. Create container documents with Private/no anonymous access.
3. On that container, IAM > Add role assignment > Storage Blob Data Contributor
   > Managed identity > Virtual machine > vm-labsphere-dev-01.
4. Report deployment success and the non-secret account/container name.
5. Validate the VM's managed-identity access with a synthetic blob. The account
   endpoint is https://stlabspheredev01.blob.core.windows.net if that name is
   actually provisioned. Never share keys, tokens or SAS URLs.

The role assignment requires roleAssignments/write at the appropriate scope.
Portal data access can require a separate Blob data role for the human and a
current-IP firewall rule; Entra default authentication does not grant permission.
These access requirements should not be resolved by enabling account keys.

## Cost, problems and rollback

No new cloud charge caused by this review. Future storage charges depend on
East US LRS/Hot usage, transactions, retained versions/deleted data and egress;
no fixed estimate or free-tier entitlement is claimed. No new problem found.
Before creation, changes can be abandoned in the wizard. After creation, inspect
all data and retention before considering deletion; do not delete the account
as a troubleshooting step. Follow-up validation and backup setup remain pending.
