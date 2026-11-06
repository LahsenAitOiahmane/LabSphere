# Development application accounts and live RBAC verification

Date: 2026-11-05, Africa/Casablanca.

## Explicit authorization / provisional assignments

User requested application accounts, role/CRUD validation, careful documentation,
a dedicated Jira story in its correct sprint, and evidence-based statuses. User
clarified that roles are provisional team assignments for development/testing;
final production will use actual CAC people and approved business role decisions.

Planned development matrix (not production authority): lahsen=DIRECTEUR,
sultan=RESPONSABLE_POLE, mohamed=TECHNICIEN, anas=QUALITE and one clearly named
UTILISATEUR test account to exercise the fifth role. Scoped roles get only an
explicit synthetic test pole. Existing master administration/MFA remains separate.
Unique initial passwords must remain private on VM, require change for handoff,
and never appear in Git/chat/Jira/test artifacts. Do not send credentials to team.

## Actual discovery and commands

- Read AGENTS.md, git status, accepted identity helper/recovery/protocol and
  equipment authorization/controller/domain source. Read triage skill for fit;
  bug triage is not this explicit new-story/access-setup request, so no triage
  workflow applied and no skill-based approval pause introduced.
- Retrieved connected Jira site identity; searched account/role work to avoid
  replacing existing SCRUM-74/80/111 scopes. Dedicated live team-account/acceptance
  story is distinct from deployed realm, frontend OIDC and master-MFA stories.
- Listed actual board1 sprints: S1 - Identite et equipements is id15 (future).
  This work belongs there; no sprint lifecycle/dates/name changes authorized.
- `git fetch origin main` and normal merge into lahsen updates local source to
  accepted d60c7bb while preserving prior dirty/untracked journals. No force push,
  reset, developer-ref change or new main merge. Source tests read from accepted code.
- SSH shows current release d60c7bb, delivery inactive/timer active. Last verified
  app realm had0 enabled users and8 migrated equipment tables; confirm live state
  again before mutations and preserve fresh verified backup.

## Proposed implementation / validation

Use a bounded temporary operator service identity only for provisioning, avoiding
another human-master password reset or OTP bypass. Stop/wait delivery, briefly
restart only Keycloak through reviewed optimized bootstrap, then private loopback
admin API; remove/verify temporary identity and restore timer even on failure.
No new public admin route/port or SPA password grant.

Test real public authorization-code/PKCE, issuer/audience/role/pole claims, refresh,
logout and application APIs through HTTPS. Use marked synthetic poles/types and
equipment for CRUD/idempotency/concurrency/scope/read-only/price masking tests.
Archive synthetic equipment through supported API, retaining audit/outbox/catalog
references; no hard SQL cleanup or modification of unrelated business records.
Document actual UI vs protocol-test coverage without overstating browser checks.

## Cost, rollback and next steps

Existing development VM/services only; no new paid Azure resources. Keep root-only
identity snapshots, credentials and sanitized test evidence outside repository.
Back up/restore before and after changes. Failed provisioning must not adopt or
reset unrelated existing accounts; keep only explicitly tagged, recoverable objects.
Production gate must replace/revoke these test mappings before real CAC rollout.
Record Jira key/sprint, exact executed changes and results below before completion.

## Jira planning actually created

Created SCRUM-124 Story under E2/SCRUM-59, assigned Lahsen, sprint15
S1 - Identite et equipements. Includes explicit provisional role matrix, secret
handoff/forced-change requirements, protocol/API vs UI evidence boundaries,
CRUD/RBAC/scope/idempotency/concurrency, supported archival/audit and backup/
operator cleanup criteria. Initial status To Do before work transition; sprint
assignment verified by create response. Existing SCRUM-74/80/111 retained.
Created separate S6/id9 production-gate Task to replace/review test identities
with actual CAC people/roles/poles before final production; To Do, no fabricated
production identity/authority. Neither sprint started/closed/reordered.

## Actual execution: account provisioning and protocol/API acceptance

The production-replacement task is SCRUM-125. SCRUM-124 moved from To Do to
In Progress before implementation. The five-role matrix above was executed,
including qa-utilisateur for the fifth role and DEVTESTA for scoped users.
These are application-realm accounts; GitHub branch rights are independent.

Commands actually run, with their purpose:

1. `sudo systemctl start labsphere-postgres-backup.service`: capture the existing
   database/identity state and verify an isolated restore before mutation.
   Set `20261105T163742Z-13273416` passed at16:37:59UTC in14.43s for cac,
   keycloak and postgres, including recovered administrator OTP verification.
2. `py -3 -B -m unittest discover -s infra/identity -p 'test_*.py'` locally:
   validate role definitions, private ownership, foreign-account refusal,
   same-origin HTTPS credential submission, exact role/pole assertions,
   mandatory password-change cleanup and safe access logging. Final result17 pass.
3. `tar -cf .tools/development-accounts-SCRUM-124.tar infra/identity`, then `scp`
   the reviewed operator source to the VM and extract under the dedicated
   `/home/azureuser/labsphere-development-accounts` directory. This is explicit
   operator execution of reviewed source, not a claim of a main/automatic rollout.
   PEM selection used `-i` without reading/printing the key; BatchMode,
   IdentitiesOnly, known-host checking and bounded connection time were retained.
4. `sudo python3 -B /home/azureuser/labsphere-development-accounts/infra/identity/provision_development.py --apply`:
   completed with exit0 and all five provisioning/login/refresh/logout success
   markers. Private credentials are generated uniquely, never shell arguments
   or tool output. The process used a bounded supported Keycloak temporary
   service-administrator bootstrap, paused/restored delivery polling and briefly
   restarted only Keycloak. Human master password/OTP was not reset or removed.
5. Actual HTTP authorization-code/PKCE S256 flows traversed the public HTTPS
   origin with normal certificate trust, cookie state and exact redirect/origin
   checks. All five tokens had expected issuer/audience/business role/pole claims;
   public CORS, refresh, RP logout and rejected refresh after logout passed.
   This is protocol/API integration, not authenticated browser UI automation.
6. Live equipment API exercised persisted create/read/update/archive, same-key
   idempotent retry, changed-body409, ETag/stale409, manager own-pole updates,
   cross-pole write403/read404/filter403, read-only roles, purchase-price masking,
   director-only catalog/archive operations and server-filtered results.
7. Synthetic references DEVTESTA/DEVTESTB and type DEVTEST use explicit TEST
   SCRUM-124 descriptions. Equipment IDs1/2 were archived through supported
   HORS_SERVICE -> REFORME -> archive transitions. Active synthetic query returned0;
   director archived query returned2; other roles received403. Retained12 audit
   rows and9 transactional outbox rows. No direct SQL cleanup or modification of
   unrelated equipment; outbox persistence does not prove RabbitMQ publication.
8. All five accounts were then set to temporary-password/UPDATE_PASSWORD and
   their sessions closed in finally. The operator client was deleted and its
   absence independently checked; no permanent service administrator remained.
9. A second backup/isolated restore passed: `20261105T165708Z-f22de0a2`, verified
   16:57:26UTC in14.66s for the same three databases and master OTP recovery.
   Normal seven-verified-set retention removed an old verified October16 set;
   no live database was restored and no live volume removed.

## Access-log privacy issue and resolution

Inspection identified Ubuntu combined access logging as unsafe for actual OIDC
callback/logout query parameters. The generated passwords and admin tokens were
not printed, but the original access log had sensitive OIDC parameter values.
This was fixed during this task; do not claim the first test never generated
such server log entries.

Changed `infra/edge/labsphere-https.conf`: define `labsphere_public` with IP/time/
method/path/protocol/status/bytes only and apply it to both HTTP/TLS listeners.
Query strings and sensitive headers are omitted. The provisioning tool now
refuses first-time public acceptance without that reviewed format installed.

The bounded operator script `.tools/install-log-privacy.py` was uploaded/run with
sudo. It saved a root-private prior edge config under the identity directory,
installed the reviewed template, ran `nginx -t`, and gracefully reloaded. Initial
legacy-log ownership validation refused Ubuntu's actual www-data:adm0640 log;
the guard was corrected to accept only root or actual www-data UID, a bounded
regular non-symlink file, and no world write. The script then redacted sensitive
query parameter values in place while preserving request metadata. No raw-copy
artifact or secret-bearing lines were exported. Final sanitized result:

- 42 parameter values redacted across311 retained legacy request lines.
- Zero remaining unredacted values for the enumerated sensitive parameters.
- New log `/var/log/nginx/labsphere-access.log`, root:adm0640.
- A real `/health?oidc-privacy-probe=NONSECRET_LOG_CHECK` request returned200;
  inspection found the method/path but not the non-secret query marker in the log.
- Configuration backup remains root-private. Do not restore a query-logging
  format while public OIDC is in use. This check covers access logs; it is not a
  blanket guarantee about arbitrary future application/error logs.

The TLS syntax fixture gained bounded4MiB tmpfs at /var/log/nginx so the pinned
read-only nonroot container can validate the new log file safely. Actual command
`sudo bash /home/azureuser/labsphere-development-accounts/infra/edge/test-tls.sh`
passed nginx syntax validation, network disabled and no ports published.

## Independent final checks and evidence

Uploaded/executed the bounded `.tools/verify-development-accounts.py` with sudo;
it reads only safe identity/database/container/backup metadata and prints no
credentials or raw logs. Results:

- Exactly five intended business-role mappings and UPDATE_PASSWORD on all five;
  scoped users only DEVTESTA, DIRECTEUR/QUALITE global equipment reads.
- Credentials file root0600, parent root0700; completion marker passed.
- Zero temporary recovery clients and zero associated service-account users;
  existing lahsen-admin has one OTP credential. No OTP value read/exported.
- Twelve containers healthy; delivery timer active; current application release
  remains d60c7bbcb454cd2c1361adebe63d7f5e8bceda0e.
- Backup service Result=success / ExecMainStatus=0; two isolated restores verified.
- Final source rerun `provision_development.py --apply` returned
  DEVELOPMENT_ACCOUNTS_ALREADY_COMPLETED with no credential/role changes.
- Identity17 tests and edge12 tests passed; `git diff --check` passed. Final
  required GitHub CI is recorded separately below once the source PR exists.

Only `acceptance.json` was deliberately copied as a sanitized handoff, checked
for its fixed public result fields, and versioned at
`docs/reports/2026-11-05-development-account-rbac-acceptance.json`. It contains
roles, scopes, test names, fixture IDs and counts. No credential state was copied.
`docs/development-accounts.md` covers role matrix, private first login, scope,
test limitations, operator behavior and production replacement. README links it.

## Configuration, cost, rollback and pending review

Added admin-only ownership attribute labsphere_dev_assignment=SCRUM-124 while
preserving existing user-profile fields. Role/pole attributes remain admin-only.
No SPA password grant, client secret, public management route, GitHub privilege,
Azure networking/billing change or new paid resource. Existing VM/storage/egress
and small backup/log usage continue; no new price assumption or free-tier claim.

Private initial credentials reside only at
`/srv/labsphere/config/identity/development-accounts-SCRUM-124/credentials.json`.
Owner reads in their own private SSH terminal and hands each user their own value
privately; do not paste in chat/Jira/Git/screenshots. First human login must change
it. No automatic messages/emails sent. These credentials are provisional, not
final CAC access. The temporary operator was removed; retained private state is
for ownership/audit/recovery, not a standing administrator credential.

Rollback: disable/revoke the specific story-owned app accounts via private
administration, retaining historical actor IDs and audit. Do not hard-delete
equipment/audit/outbox or reset unrelated accounts. Retain supported synthetic
catalog/archive data until deliberate retention review. Restore a coordinated
verified backup only after considering later writes; never blindly overwrite the
shared DB. Keep query-free edge logging, TLS and renewals. Home-directory upload
contains source only; ignored local archives/scripts are not runtime secrets.

User-reported actions from prior task: PR43/31 accepted and Sultan updated. They
were independently checked in the preceding verification journal. No additional
user execution or human first-login/UI review is claimed for this task.

Next: owner reviews source/docs and completes a first human login/password change
and visual equipment acceptance; SCRUM-124 should remain In Review until accepted.
SCRUM-125 is To Do in S6: CAC-approved real identities/roles/poles and final
authentication/retention policy before production. Sprints were not started,
closed or renamed. Other domain implementations remain developers' work.

## Source review submission and additional boundary checks

PR45 versions the work from lahsen to main; owner alone merges. SCRUM-124 actually
transitioned In Review (comment10160), S1/id15; SCRUM-125 independently confirmed
To Do and SCRUM-80 received protocol/API evidence (comment10161) while remaining
In Review for visual acceptance. No passwords sent or approvals impersonated.

External `py -3 -B infra/edge/check_public.py` and identity/check_public.py pass:
HTTPS/assets200, HTTP308, fresh12up, API401, admin/raw404,13 tested internal ports
unreachable and public identity boundary probes pass. This is current external
evidence after account provisioning and edge repair.

During final source review, strengthened the access-log gate from a denylist to
an exact variable allowlist so query_string, request_body, arbitrary header and
braced-variable alternatives cannot silently bypass the privacy precondition.
The same17 identity tests include these additional rejected forms. No account
rerun or live data mutation required for this source-only guard improvement.

## Final exact-source CI and handoff

Source8b67e4462531002c0146a8adb8df6dda4f658f21 on
https://github.com/LahsenAitOiahmane/LabSphere/pull/45 passes all four required
checks in both PR CI42073106743 and push CI42073092819: Backend quality,
Frontend quality, Platform safety and Secret scan. PR metadata/Jira linkage
42073106687 passes on that same head. Earlier cc40235 CI was superseded/cancelled
by the additional privacy-guard fix; it is not used as final source evidence.
No check was disabled, vulnerability threshold lowered or source auto-merged.

Required GitHub Actions build/test/security execution succeeded with no cloud
credential requirement. It consumes ordinary CI runner minutes; no new paid
Azure service was provisioned. Main remains owner-controlled. A merge versions
the operator source and evidence; it does not replay provisioning in application
delivery or reset people's passwords. The live authorized account/edge work is
already complete and independently verified above.

These final run results were added after source submission and are also recorded
as PR/Jira evidence. This local journal-only checkpoint can be versioned with the
next reviewed documentation change; no recursive CI rerun solely to embed its own
result. All substantive source/runbooks/journal evidence is in the passing PR.
Final statuses: SCRUM-124 In Review in S1, SCRUM-125 To Do in S6, SCRUM-80 remains
In Review for visual acceptance. Next owner review/first human password change;
no additional root recovery or manual token input needed for provisioning.
