# Azure Blob managed-identity verification

Date: 2026-10-15 (Africa/Casablanca).
Status: managed-identity data access and normal operations verified. The current
synthetic blob is deleted; its 150-byte historical version remains intentionally
recorded for authorized version cleanup. No business data touched.

## Scope and authorization

User reported completion of the preceding stlabspheredev01/documents setup and
container-scoped VM identity assignment. The announced next operation was to
verify upload/download from the VM. This test creates a uniquely named tiny
synthetic object, verifies integrity/version retrieval and unauthenticated denial,
then deletes only that object's current copy. The original attempt to also delete
its historical version was refused, as detailed below. No business objects,
containers, storage account, firewall or role assignments are modified.

## Commands and purpose

Read AGENTS.md, Azure Storage skill instructions, ADR-002, repository status and
infra/journal inventory. Consulted official Microsoft REST/identity/versioning
documentation. Remote preflight via existing verified SSH: python3 --version,
date -u and getent hosts stlabspheredev01.blob.core.windows.net. Results: Python
3.12.3 available, clock UTC, account endpoint resolves to Azure Blob DNS/IP.
No new Python package or Azure CLI is required.

Added infra/scripts/verify-azure-blob.py using Python's standard library. It
restricts endpoint construction to a valid public Azure storage account name,
bypasses proxies, refuses HTTP redirects, requests a Blob-audience token from
Azure IMDS, and retains the token only in memory. Output contains only status,
safe error codes/request IDs and the unique synthetic object name/hash. No key,
token, SAS URL or real blob list/content is logged. --write-test is explicit;
without it the script only checks container access.

Execution commands (the syntax parse was checked separately after initial run):

```bash
python3 -c 'import ast,pathlib; ast.parse(pathlib.Path("/tmp/labsphere-verify-azure-blob-20261015.py").read_text())'
python3 /tmp/labsphere-verify-azure-blob-20261015.py --account stlabspheredev01 --container documents --write-test
```

scp transfers the versioned script to that VM-only temporary path. PUT uses a
random _verification/labsphere-<uuid>.txt name and If-None-Match: * to avoid any
overwrite. GET checks SHA-256 and metadata; a GET with the returned version ID
checks versioning. Anonymous GET targets the known existing object, so a denial
is meaningful. Finally, DELETE current uses its ETag, followed by a GET expecting
404. The saved script no longer attempts deletion of historical versions: that
requires separate authorization and retention policy. No permanent purge requested.

## Cost and recovery

Only a few storage transactions and less than one KiB of synthetic data are
expected; exact bill not queried. Historical versions remain billable until
explicitly deleted or handled by lifecycle; the seven-day soft-delete window does
not automatically expire an undeleted historical version. VM/disk/IP charges continue. No new
Azure resource or paid tooling is introduced.

Cleanup runs even if a verification check fails. If it cannot complete, retain
the exact synthetic object name in this journal and resolve access before retrying.
Never delete the documents container/account or unrelated versions for cleanup.
No real user data is backed up or restored by this smoke test.

## Actual verification results

Account endpoint: https://stlabspheredev01.blob.core.windows.net.
Container: documents. Test executed from the VM host with its managed identity;
the future document-service container path was not tested yet.

| Operation | Result |
|---|---|
| IMDS Blob-audience token | Obtained; never printed/persisted |
| Container properties access | HTTP 200 |
| Upload new synthetic blob | HTTP 201 |
| Download/hash/metadata | Passed |
| Versioned retrieval | Passed |
| Anonymous GET of known existing blob | HTTP 401, access denied |
| Conditional delete current blob | HTTP 202 |
| Authenticated GET after delete | HTTP 404 (independent follow-up inspection) |
| Attempt to delete historical version | HTTP 403 OperationNotAllowedOnAutomaticSnapshot |

Exact synthetic artifact:

- Name: _verification/labsphere-2d45f429dc474797813311209700be58.txt.
- Body length: 150 bytes, generated text with no business/personal data.
- SHA-256: 1e03085f0ae9be8f75a170b52d0d626e2d792c4c4880c35152e22a39a30db5fb.
- Version ID: 2026-10-15T12:24:18.7438905Z.
- Deletion-attempt request ID: 148a8d97-501e-0071-31a0-5ce35f000000.

The initial smoke test exited 1 because its cleanup incorrectly assumed the
normal data role could delete previous versions. Official Azure versioning
documentation distinguishes current-blob delete (Data Contributor) from previous-
version delete (deleteBlobVersion/action, supported by Blob Data Owner). The
specific service response is recorded above; no independent IAM inventory was
available to attribute every aspect of that error. The VM role was NOT broadened,
and neither retention nor account-key/network settings were weakened.

Read-only follow-up with --inspect-test-blob listed only the exact synthetic name:
one 150-byte VersionId record, not marked deleted, and no current blob (GET 404).
This is retained historical data, not a failed application upload/delete. Do not
claim that it expires after seven days without a version-delete/lifecycle action.
The final script treats explicit retention of test history as an expected output,
and refuses to purge it. Future repeated write tests each retain a small version.

Added a read-only inspection mode restricted to the exact synthetic name pattern.
It returns current GET status and safe retention metadata, never unrelated blobs.
Final validation used syntax parsing, the read-only container probe, and exact
artifact inspection; no second test blob was created.

The final syntax check returned SCRIPT_SYNTAX_OK. Updated the Blob setup guide
and ADR-002 with the observed implementation status, preserving the distinction
between user-reported portal settings and independently tested data operations.
Local git diff --check returned no tracked-file whitespace errors; the added
files remain untracked, so that command does not validate their whitespace.

No account/container/RBAC/firewall/retention modification was made by the
assistant. User provisioned those through the portal. Live data-plane tests prove
the endpoint/container are reachable and usable by the VM, but do not inventory
all account security properties or exact IAM scope. No commit/push/PR created.

Next: authorized cleanup/lifecycle for test history, database backups and restore
exercise, budget alerts, and document-service Azure adapter. Keep version deletion
separate from the normal application role to protect evidence history.

## References

- [VM managed-identity tokens](https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/how-to-use-vm-token)
- [Blob Entra authorization](https://learn.microsoft.com/en-us/azure/storage/blobs/authorize-access-azure-active-directory)
- [Put Blob](https://learn.microsoft.com/en-us/rest/api/storageservices/put-blob)
- [Delete Blob](https://learn.microsoft.com/en-us/rest/api/storageservices/delete-blob)
- [Blob versioning](https://learn.microsoft.com/en-us/azure/storage/blobs/versioning-overview)
