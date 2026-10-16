# Keycloak permanent administrator handover verified

Date: 2026-10-15 (Africa/Casablanca).
Status: administrator handover verified; OTP enrollment remains pending.

## User-reported changes

The user signed in using the new personal administrator and deleted the temporary
account through Keycloak. No password or other credential was supplied to the
assistant. Account creation/deletion was performed by the user, not by a script.

## Commands run and purpose

Read AGENTS.md, git status --short and the journal directory to follow the
mandatory task journal rule and preserve unrelated working-tree changes.

Connected using the existing SSH key, BatchMode=yes, IdentitiesOnly=yes,
StrictHostKeyChecking=yes and a ten-second timeout. Remote script used
`tr -d '\r' | bash -s` to normalize Windows stdin line endings.

```bash
cd /srv/labsphere/deploy/dependencies
sudo docker compose ps
sudo docker compose exec -T postgres psql -U postgres -d keycloak -v ON_ERROR_STOP=1 -At
```

psql received these read-only statements through stdin:

```sql
SELECT 'bootstrap_present=' || EXISTS(
 SELECT 1 FROM user_entity u JOIN realm r ON r.id=u.realm_id
 WHERE r.name='master' AND u.username='bootstrap-admin'
);

SELECT 'enabled_master_admin=' || u.username
FROM user_entity u JOIN realm r ON r.id=u.realm_id
JOIN user_role_mapping m ON m.user_id=u.id
JOIN keycloak_role k ON k.id=m.role_id
WHERE r.name='master' AND u.enabled AND k.name='admin' AND k.client_role=false;

SELECT 'admin_otp_enrolled=' || EXISTS(
 SELECT 1 FROM credential c JOIN user_entity u ON u.id=c.user_id
 JOIN realm r ON r.id=u.realm_id
 JOIN user_role_mapping m ON m.user_id=u.id
 JOIN keycloak_role k ON k.id=m.role_id
 WHERE r.name='master' AND u.enabled AND k.name='admin'
 AND k.client_role=false AND c.type='otp'
);
```

The final query inspects only whether an OTP credential exists; it does not read
credential contents, secrets, OTP seeds, passwords or hashes.

## Validation results

- SSH command exited 0.
- All four dependency containers remain healthy.
- bootstrap_present=false.
- enabled_master_admin=lahsen-admin.
- admin_otp_enrolled=false.
- Actual administrator login is user-reported. SQL verifies identity/role state
  but cannot independently prove browser login or a future OTP challenge.

## Changes, configuration and cost

The assistant added only this journal. No live identities, passwords, roles,
authentication policies, service configuration or Azure resources were modified.
No new Azure SKU or incremental service cost; existing VM/disks/IP still bill
under their existing settings. No errors or recovery actions were needed.

## Next steps and recovery notes

1. In master, edit lahsen-admin and add Configure OTP under Required user actions.
2. Sign in again, enroll an authenticator privately and confirm a subsequent
   login succeeds. Do not share the QR code or OTP secret in chat.
3. Then proceed to backup/budget setup and Azure Blob provisioning using ADR-002.

No rollback is needed for these read-only checks. If permanent administrator
access is lost later, use Keycloak's supported administrator recovery procedure;
never edit identity database rows directly. Removing unused bootstrap environment
variables/secret mounts is a separately reviewable cleanup; no secret file was
deleted in this task.
