# Development accounts and five-role acceptance

Prepared 2026-11-05 on the Azure **development** environment after accepted release
`d60c7bb`. [SCRUM-124](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-124)
belongs to S1 Identité et équipements / E2 Authentication and RBAC. These are
owner-authorized team testing assignments, not statements of CAC job authority.

| Application username | Development role | Equipment scope and permissions |
| --- | --- | --- |
| lahsen | DIRECTEUR | All poles; create/update/catalog administration/archive; prices visible |
| sultan | RESPONSABLE_POLE | DEVTESTA only; read/create/update and prices; no archive/catalog writes |
| mohamed | TECHNICIEN | DEVTESTA read only; purchase prices hidden |
| anas | QUALITE | Read across poles with prices; no writes/archive/catalog administration |
| qa-utilisateur | UTILISATEUR, synthetic test account | DEVTESTA read only; purchase prices hidden |

These permissions describe the implemented equipment domain. Other domain features
have their own delivery work. The app account `lahsen` is distinct from private
Keycloak master administrator `lahsen-admin`; no master administration or invented
ADMIN business role was granted to teammates. Existing master password/OTP stays
unchanged by account provisioning.

## First login and private handoff

Open https://172.208.106.244/ and choose Se connecter. Each user has a unique initial
password and **UPDATE_PASSWORD** required at their first human login. Complete the
password change in your own browser before using the equipment register.

Only the VM owner/root can read the private handoff:

```bash
sudo cat /srv/labsphere/config/identity/development-accounts-SCRUM-124/credentials.json
```

Read this only in your own private SSH terminal, never a captured agent command,
chat, Jira, PR, screenshot, Git commit or shared log. Share each person's initial
credential separately through an approved private channel. Nothing is emailed
automatically. The JSON is root0600 inside root0700 state. It contains sensitive
initial passwords; do not download/copy it into the repository. Reserved
`@labsphere-dev.invalid` profile addresses identify provisional test records;
no external email was sent or actual CAC contact information invented.

After a person changes their password, the original value is no longer their
current password. The completed provisioning tool never resets accounts on rerun.
Future user/role/password management is an explicit private administration action,
not a replay of this first-time test setup.

## Executed acceptance and retained test objects

Real HTTPS protocol/API integration was executed from the VM against its actual
public IP/origin using normal certificate verification, cookies, authorization
code, state and PKCE S256. The SPA public client stays free of password grant and
client secrets. Tokens are kept only in process memory and not exported.

Verified for all five roles: actual login, issuer/audience/role/pole claims, CORS,
refresh, RP logout and rejection of refresh after logout. The live API verified:

- DIRECTEUR creation/read/persisted update/archive; same-key idempotent retry and
  changed-body rejection; ETag and stale-version409.
- RESPONSABLE_POLE own-pole update, cross-pole write403/read404/filter403.
- QUALITE global reads, TECHNICIEN/UTILISATEUR scoped reads and price redaction,
  forbidden writes403 and director-only archive/catalog operations.
- Server-filtered results; all synthetic equipment archived through valid
  HORS_SERVICE → REFORME → archive transitions; no active synthetic equipment left.
- Transactional evidence:12 audit entries and9 outbox records retained. Outbox
  publication is separate work; this does not claim RabbitMQ delivery occurred.

References `DEVTESTA`, `DEVTESTB` and type `DEVTEST` are clearly named TEST SCRUM-124.
Synthetic equipment IDs1/2 are archived, with names beginning TESTSCRUM124. These
catalogs and audit/outbox rows are deliberately preserved: no direct SQL deletion,
audit mutation or volume cleanup was used. Scoped team users can create later
development records in DEVTESTA. Final production must use actual approved poles.

The sanitized [acceptance artifact](reports/2026-11-05-development-account-rbac-acceptance.json)
contains check names, role scopes, fixture IDs and counts, never credentials/tokens.
This is protocol/API coverage, not a claim that a human completed every React UI
flow or first-password-change screen. Existing component/integration CI and the
prior live anonymous UI/login-route check are separate evidence. Owner review and
first-login visual acceptance remain explicit.

## Operator implementation and recovery

```bash
python3 -B infra/identity/provision_development.py       # public plan only
# Exact reviewed operator source, prepared VM, explicit owner authorization:
sudo python3 -B /path/to/reviewed/infra/identity/provision_development.py --apply
```

Root-only apply requires existing private state, no active delivery, a recent
verified backup, immutable optimized operator image and query-free edge logging.
The temporary admin context pauses/resumes the timer, briefly restarts Keycloak
for supported bootstrap service administration, refreshes its short-lived token
as needed and deletes/verifies its service client in finally. It does not reset
the master administrator password or read/remove OTP secrets. No public management
endpoint, persistent service administrator or developer deployment privilege.

Ownership marker `labsphere_dev_assignment=SCRUM-124` is admin-only. An existing
unowned username, unexpected role/pole grant or changed identity causes refusal,
not silent adoption/escalation. Partial failures keep private state for inspection,
require password change on managed accounts and clean up the temporary operator.
Only an unfinished owned setup can resume; a completed run returns without any
password/role changes. Never delete a completed marker to reset people's accounts.

API test failures still attempt to archive only owned, clearly marked fixtures.
If unavailable, retain inventory for deliberate later cleanup; no SQL hard delete.
Rollback/revoke provisional access through private admin by disabling/revoking the
specific story-owned accounts and preserving audit identity links. Restore a DB
backup only as a coordinated recovery taking later writes into account.

Public access logging uses method/path/protocol/status/bytes, omitting query,
Referer, cookies and Authorization. This protects OIDC callback/logout parameters.
Legacy credential query values found during acceptance were redacted while
preserving request metadata; no raw-copy artifact was exported. Future acceptance
refuses an edge configuration that would log those query credentials again.

## Production prerequisite

[SCRUM-125](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-125), S6 security,
is **To Do**: obtain CAC-approved named identities/roles/poles; replace or revoke
development grants/accounts; handle initial handoff secrets and synthetic data
under approved retention; establish final authentication policy and rerun access
tests before promotion. Do not use this provisional role matrix as production
authorization. No additional paid Azure resource was created for this setup.

Detailed execution/provenance, backup results, cleanup, CI and review status:
[task journal](journal/2026-11-05-provision-development-accounts-rbac.md).
