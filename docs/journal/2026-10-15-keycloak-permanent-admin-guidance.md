# Keycloak permanent administrator: current state and next steps

Date: 2026-10-15 (Africa/Casablanca). Task: answer the user's next-step question
with a verified Keycloak administrator handover procedure.
Status: read-only checks and guidance complete; permanent account creation and
bootstrap removal are user steps, not completed changes.

## Commands run and purpose

Local: read AGENTS.md, git status --short, infra/compose/README.md, ADR-002 and
journal directory. Purpose: preserve existing changes, follow the journal rule,
and verify the accepted Azure/Blob direction and deployed development setup.

Remote: existing SSH key with BatchMode, IdentitiesOnly and strict host-key
verification; docker compose ps; read-only SQL through compose exec postgres
psql against the keycloak database. No credentials, hashes or tokens queried.

SQL checks performed:

```sql
SELECT 'master_enabled_users=' || count(*)
FROM user_entity u JOIN realm r ON r.id=u.realm_id
WHERE r.name='master' AND u.enabled;

SELECT 'bootstrap_present=' || EXISTS(
 SELECT 1 FROM user_entity u JOIN realm r ON r.id=u.realm_id
 WHERE r.name='master' AND u.username='bootstrap-admin'
);

SELECT 'permanent_enabled_server_admins=' || count(DISTINCT u.id)
FROM user_entity u JOIN realm r ON r.id=u.realm_id
JOIN user_role_mapping m ON m.user_id=u.id
JOIN keycloak_role role ON role.id=m.role_id
WHERE r.name='master' AND u.enabled
 AND u.username <> 'bootstrap-admin'
 AND role.name='admin' AND role.client_role=false;
```

Results: all four containers healthy; master has one enabled user;
bootstrap_present=true; permanent_enabled_server_admins=0 (direct admin-role
mapping check). No inference about all possible composite role paths is needed:
the only enabled user remains the bootstrap account.

The first stdin-driven shell probe encountered Windows CRLF on its SQL heredoc
terminator. Its read queries returned the expected counts, followed by a harmless
SQL syntax error for the unrecognized terminator. Repeated with `tr -d '\r' |
bash -s` and psql ON_ERROR_STOP=1; final SSH exit code 0 and clean results.

## User procedure (proposed, not executed)

1. Keep the SSH port-forward window open. Open http://localhost:8081/admin/.
2. Sign in as bootstrap-admin using the password retrieved privately on the VM.
3. Select master realm. Users > Add/Create user: choose a personal administrative
   username such as lahsen-admin, enable it, and save.
4. Credentials > Set password: enter a unique strong password and set Temporary
   off. Store it in the user's password manager, never journal/chat.
5. Role mapping > Assign role: select realm roles and assign master realm's admin.
   If hidden, change the filter from client roles to realm roles.
6. In a separate private browser window, authenticate as the new account and
   verify administration access to both master and cac. Keep the original
   bootstrap session open until the new login and required pages work.
7. Add Configure OTP as a required action for the new administrator, complete
   enrollment at its next login, then verify another login. Do not enforce a
   realm-wide policy without a separately validated recovery procedure.
8. Once the new account works, sign in as it and remove bootstrap-admin from
   master. Application users and the five business roles belong in cac.

## Changes and cost

Only this Markdown journal was added. No Keycloak account, password, realm,
role, MFA flow, container config or Azure resource was changed. No incremental
Azure SKU/cost; existing VM/disk/IP charges continue. No commit/push/PR made.

## Validation, rollback and follow-up

After user execution, inspect enabled permanent admin and bootstrap status using
the same read-only checks, and rely on actual browser login for authentication/
OTP proof. Database counts alone do not prove a usable login. If a new account
cannot sign in, retain bootstrap-admin and correct its password/role using the
still-open session. Never remove the last working administrator. Recovery after
all admin access is lost follows Keycloak's documented bootstrap recovery
procedure; do not edit identity tables directly.

After this handover: configure backups and budget alerts, provision Azure Blob
Storage using the accepted network/identity design, then scaffold the first
backend service and its CI. Those are separate tasks, not actions performed here.

## References

- [Keycloak bootstrap administration](https://www.keycloak.org/server/bootstrap-admin-recovery)
- [Keycloak server administration](https://www.keycloak.org/docs/latest/server_admin/index.html)
