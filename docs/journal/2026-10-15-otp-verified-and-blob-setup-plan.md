# OTP verified and Azure Blob setup prepared

Date: 2026-10-15 (Africa/Casablanca).
Status: OTP verification and setup guide complete; storage provisioning is the
next user operation, not a completed cloud change.

## User report and evidence

User reported OTP enrollment complete and asked for the next step. Read-only
verification confirms admin_otp_enrolled=true for the enabled master-realm user
lahsen-admin with admin role, and bootstrap_present=false. The query checks
existence of an OTP credential, not its secret. Actual OTP login is user-reported.

## Commands run and purpose

Local: Get-Content AGENTS.md, Azure Storage/RBAC skill instructions; Get-Command
az; git status --short. Purpose: respect task journaling, identify management
tool availability and preserve the working tree. No local az command was found;
no Azure management connector tools were available. Official Microsoft pages
were consulted for account properties, subnet service endpoints, data roles
and soft-delete behavior. No cloud write was attempted without a management session.

Remote commands over verified SSH (BatchMode, IdentitiesOnly, strict host key):

```bash
cd /srv/labsphere/deploy/dependencies
sudo docker compose exec -T postgres psql -U postgres -d keycloak -v ON_ERROR_STOP=1 -At
curl --noproxy '*' -fsS -H Metadata:true \
  'http://169.254.169.254/metadata/instance/compute?api-version=2021-02-01'
```

psql received read-only SELECT EXISTS statements through stdin for the enabled
administrator's OTP credential and the deleted bootstrap account. Windows CRLF
was stripped with `tr -d '\r' | bash -s`. The metadata JSON was immediately
filtered with python3 to name, location, resource group, subscription ID and
resource ID. No identity token endpoint was requested and no secrets were read.

Results: VM vm-labsphere-dev-01, location eastus, resource group rg-labsphere-dev,
subscription afd8c258-80b0-4143-b64a-0ce54be69c67; SSH exit 0.

## Files and decisions

Added docs/azure/blob-storage-setup.md with exact portal settings, intended
container-scoped Storage Blob Data Contributor assignment for the VM managed
identity, selected-network/service-endpoint restrictions, private documents
container, recovery controls, cost assumptions, validation and cleanup.

Uses StorageV2 Standard_LRS, East US, Hot, HTTPS/TLS1.2, no anonymous/shared-key
access, no SFTP/NFS/hierarchical namespace, 7-day blob/container soft delete and
versioning. The name stlabspheredev01 is a suggestion; availability is not tested.
The actual NIC subnet must be verified before adding its rule. A temporary human
IP allowlist may be needed for Azure Portal data access. A service endpoint does
not create a private endpoint. VM identity is VM-wide, not container-specific.

No VM/Keycloak/Compose/NSG, storage account, container or RBAC assignment changed.
Only repository Markdown was added. A new docs/azure directory received scoped
Modify access for the existing CodexSandboxUsers group so apply_patch can write
it, consistent with the earlier documented local tooling workaround. No key ACL
was relaxed. No commit/push/PR created.

## Cost, validation and next steps

Guide preparation adds no Azure resource charge. Future Blob charges depend on
bytes, requests, retained versions/deleted data and egress in East US. No fixed
price or free-tier eligibility is claimed. Existing VM/disks/IP costs continue.

OTP and bootstrap-state verification passed. Guide validation consisted of
checking the configuration against official Microsoft documentation and the
accepted ADR; actual storage creation and data-plane tests are pending. User
will create the account/container and assign the VM identity, then supply only
the non-secret account name/endpoint for connectivity checks. Subsequent tasks:
backup/restore, budget alerts and the first backend service/CI.

No problem or rollback was needed for read-only checks. If provisioning is
abandoned, this guide can remain a proposal; do not delete existing resources.
Do not share storage keys, SAS URLs or OTP seeds in the handoff.
