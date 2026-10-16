# Delivery credential exposure: do not use supplied credential

Date: 2026-10-16, Africa/Casablanca. User pasted a repository-access credential in
chat while configuring the private VM pull-delivery identity. No credential value,
prefix fragment, hash, suffix or request header is recorded here.

## Response and actual actions

- Told the user the credential is exposed, to revoke it immediately in GitHub's
  fine-grained token settings, and create a replacement with only the agreed
  LabSphere repository Contents-read/Actions-read permissions. Do not send it in
  chat, Jira, logs or source again. Revocation has not been independently verified.
- Did not authenticate with, test, store or transfer the supplied credential.
  Existing authenticated gh CLI identity is separate and unchanged.
- Used existing approved SSH access to create only the root-owned0700
  /etc/labsphere-delivery directory and inspect metadata/existence of the expected
  credential file. No file contents were read or printed, and no token file was
  created or overwritten. This prepares private manual input, not authentication.
- Continue non-secret container/build validation independently; authenticated
  main polling and timer activation wait for safe credential provisioning.

## Next private operator step

After revoking the exposed credential, generate a replacement in the user's own
browser. Enter it directly via a hidden read prompt in the user's own SSH terminal
to a root-only file, using the delivery README procedure. Do not paste a literal
credential into shell arguments/history or a captured session. Confirm only safe
credential/permission or delivery status markers, never values. Read-only access
is sufficient; do not substitute an administrator token or expand permissions.

## Cost, validation and recovery

No paid service, cloud role, app deployment or pipeline run triggered by this
response. Only a local journal and root-only empty configuration directory;
no credential use or remote GitHub mutation. Token revocation/replacement is
pending user execution; no false claim of completed rotation. No source rollback
needed. If later leaked-credential use is suspected, inspect account/token audit
activity and repository access without copying secret-bearing records into Git.

## Subsequent resolution — user confirmation and actual safe preflight

User entered a newly generated replacement through the private VM helper and
explicitly confirmed the exposed token was revoked/replaced. Revocation is
user-reported, not an independent inspection of personal token settings.
The installed fixed controller's authenticated repository/main/Actions read
preflight succeeded without revealing credential values. After real isolated
runtime/image/rollback validation, enabled the requested main-only timer; it
correctly waits for successful current-main CI. No source/workflow receives the
credential. See2026-10-16-vm-candidate-runtime-validation.md for actual commands,
costs, policy, runtime evidence and activation; the earlier pending text above
describes the initial incident checkpoint, not the final rotation status.
