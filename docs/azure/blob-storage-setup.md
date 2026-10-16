# Azure Blob Storage: development setup

Date: 2026-10-15. Status: user provisioned stlabspheredev01/documents;
VM managed-identity data-plane smoke test passed. Management-plane settings and
exact IAM scope have not been independently inventoried.
This follows ADR-002. Use the existing VM and resource group. No storage account
key or connection string should be shared or placed in Compose/Git.

## Account settings in Azure Portal

Storage accounts > Create:

| Setting | Intended value |
|---|---|
| Subscription | Azure subscription 1 |
| Subscription ID | afd8c258-80b0-4143-b64a-0ce54be69c67, verified through VM instance metadata |
| Resource group | rg-labsphere-dev |
| Account name | stlabspheredev01 if available; otherwise another unique lowercase alphanumeric name, 3-24 characters |
| Region | East US |
| Preferred storage type | Azure Blob Storage / Azure Data Lake Storage Gen2 (UI category) |
| Performance / account kind | Standard / StorageV2 (general-purpose v2) |
| Redundancy | LRS for this development environment |
| Access tier | Hot |
| Secure transfer | Required (HTTPS) |
| Minimum TLS | 1.2 |
| Anonymous blob access | Disabled |
| Storage account key access | Disabled |
| Default portal authentication | Microsoft Entra authorization |
| Hierarchical namespace | Disabled; no Data Lake requirement |
| SFTP / NFS v3 | Disabled |
| Cross-tenant replication | Disabled |
| Blob versioning | Enabled |
| Blob soft delete | Enabled, 7 days |
| Container soft delete | Enabled, 7 days |
| Point-in-time restore / immutability / object replication | Not enabled by this development procedure |
| Tags | project=LabSphere, env=dev, owner=team |

LRS stores copies within one region and does not establish cross-region disaster
recovery. Versioning/soft delete are additional recoverability controls, not an
independent backup. Version history and deleted objects can remain billable.
Production recovery/retention needs a separate decision.

## Network restrictions

In the Networking tab select public network access enabled only from selected
virtual networks and IP addresses (portal wording may separate Enabled from
Public network access scope > Selected networks).

Add the VM's existing virtual network/subnet, reported at creation as
vnet-eastus-1 / snet-eastus-1. Verify the actual pair in VM > Networking > NIC >
IP configurations before choosing them. Enable Microsoft.Storage service endpoint
on that subnet when prompted. This updates the subnet and adds a storage network
rule; it does not open an inbound VM port. Storage access still uses the public
HTTPS service endpoint with subnet-based firewall restrictions. It is not a
Private Endpoint/private IP deployment.

For initial browser administration, add your current public IPv4 address to the
storage firewall too. The browser's blob requests originate from your computer;
the SSH tunnel for Keycloak does not tunnel Azure Portal data access. Remove the
IP rule when no longer needed. Do not allow all networks to resolve a 403. The
VM IP is not a substitute for its service-endpoint subnet rule in the same region.

No Azure Bastion, NAT Gateway or Private Endpoint is needed for this initial
setup. Do not enable billable network services merely to follow this guide.

## Create a private document container

After creation, open account > Data storage > Containers > Add container:

- Name: documents.
- Anonymous access: Private (no anonymous access).
- Do not enable version-level legal hold or locked WORM retention here.

If portal operations fail, check both network permissions and Azure data roles.
An account Owner/Contributor role does not by itself authorize blob access through
Entra. Grant the human account Storage Blob Data Contributor at the storage-account
scope only if needed for this provisioning/validation, with a management-plane
Reader role where necessary to navigate the portal. Prefer temporary provisioning
access rather than broad permanent rights. Do not enable Shared Key as a workaround.

## Grant the VM access

Open documents container > Access Control (IAM) > Add role assignment:

- Role: Storage Blob Data Contributor.
- Assign access to: Managed identity.
- Type: Virtual machine.
- Member: vm-labsphere-dev-01.
- Scope: this documents container.

The built-in role supports read/write/delete for document storage. Do not grant
Owner, Contributor or a subscription-wide data role to the VM. Creating this
assignment requires Microsoft.Authorization/roleAssignments/write, for example
via Owner, Role Based Access Control Administrator, or User Access Administrator
at the relevant scope. If the action is unavailable, use the subscription's
authorized administrator; do not broaden the VM's role.

Allow time for RBAC propagation before diagnosing authorization failure. Use
system-assigned managed identity, not the VM login or a Keycloak account.

This is a VM-level identity: multiple workloads able to reach Azure IMDS may be
able to request its tokens. It is not per-container isolation. Before assigning
additional cloud permissions, restrict IMDS access to the intended workload or
use a hosting platform with per-workload identity. Current PostgreSQL/Redis are
on the internal Docker network; future document-service needs controlled egress
for managed identity and Blob HTTPS access.

## Information to retain and share

Record the account name, Blob service endpoint, private container name, exact
network rule, VM identity principal ID, role/scope and any human data role. The
account name and endpoint are not secrets. Do not share account keys, SAS URLs,
tokens, passwords or authenticator QR codes.

Expected endpoint shape:

```text
https://<actual-account-name>.blob.core.windows.net
```

Future document-service configuration uses that endpoint plus documents, Azure
Identity and the Blob SDK; it never stores an account connection string.

## Validation checklist and observed status

1. Confirm properties: StorageV2, Standard_LRS, East US, Hot, HTTPS/TLS1.2,
   shared-key and anonymous access disabled, expected retention/versioning.
2. Confirm actual subnet endpoint and storage firewall allowlist.
3. Confirm the container exists and the VM's data role is container-scoped.
4. From the VM, obtain a managed-identity token without printing it and upload,
   read/hash-check and remove one synthetic test blob. Verify recovery controls
   with test data only. Use infra/scripts/verify-azure-blob.py; --write-test creates
   one synthetic object and deletes its current copy, retaining version history.
5. Check unauthenticated access to that test blob fails. Random missing paths
   alone are insufficient proof of privacy.
6. Set a budget/alerts and capture the test results in a new journal.

Observed: VM managed-identity container access, upload, download/hash/metadata,
version retrieval and current-object deletion succeeded; anonymous access to the
existing test blob was denied. An independent follow-up confirmed current GET
404 and one retained 150-byte historical version. Historical version deletion
was refused; no permissions or recovery settings were broadened. Seven-day soft
delete does not automatically expire an undeleted historical version. Account
properties, exact network/RBAC scope, budget alerts and application-container
identity/egress remain to be independently validated.

See [actual commands, results and retained test artifact](../journal/2026-10-15-blob-managed-identity-verification.md).
OTP was independently confirmed on the permanent Keycloak administrator earlier.

## Cost and cleanup

This account is usage-priced: stored bytes, requests, retained versions/deleted
objects and applicable egress; LRS/Hot/East US are the pricing assumptions.
No fixed monthly price was calculated and eligibility for free allowances was
not verified. Compare the Azure calculator before Create. Budget alerts notify;
they are not spending caps. VM auto-shutdown does not stop Blob storage charges.

For rollback, remove only test data and unneeded role/IP rules after inspecting
their targets. Before deleting the account, enumerate and export required blobs,
versions and recovery data. Account deletion can remove everything in it; soft
delete is not permission to delete the whole account. No deletion commands are
included or executed by this procedure.

## References

- [Create account](https://learn.microsoft.com/en-us/azure/storage/common/storage-account-create)
- [Storage virtual networks](https://learn.microsoft.com/en-us/azure/storage/common/storage-network-security-virtual-networks)
- [Blob data roles](https://learn.microsoft.com/en-us/azure/storage/blobs/assign-azure-role-data-access)
- [Blob soft delete](https://learn.microsoft.com/en-us/azure/storage/blobs/soft-delete-blob-enable)
- [Pricing calculator](https://azure.microsoft.com/en-us/pricing/calculator/)
