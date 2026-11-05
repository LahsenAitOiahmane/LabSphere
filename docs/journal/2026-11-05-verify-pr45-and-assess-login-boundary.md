# Verify PR45 deployment and assess the public login boundary

Date: 2026-11-05, Africa/Casablanca.

## Request and execution boundaries

User reported merging PR45 and seeing Keycloak when starting authentication.
Requested verification of the deployed platform and feasibility of a frontend
login page communicating with Keycloak through internal APIs. This task verifies
the current boundary and assesses choices; it does not implement a replacement
login flow, enable password grants, change users/passwords/MFA, or install a theme.
Prior task's final CI journal notes were already dirty and remain preserved.

## Commands actually executed and purpose

- Read AGENTS.md, git status, accepted edge/identity runbooks and frontend auth
  implementation. Current frontend uses keycloak-js code flow and PKCE; Nginx
  exposes selected cac realm login/protocol/resources under the same HTTPS origin.
- `gh pr view 45 --json state,mergedAt,mergeCommit,headRefOid,url`: independently
  confirms MERGED at18:00:07UTC, merge71bbc5c6392f55b466ca1e542a44cd8ec0211967.
  User merge report is confirmed; agent did not perform a merge or branch rewrite.
- `gh run list --branch main ...` and `gh run view 42080039748 ...`: exact merge
  SHA's main push CI succeeded. Backend quality, Frontend quality, Platform safety
  and Secret scan all pass. No check disabled or rerun merely to hide a failure.
- `py -3 -B infra/edge/check_public.py`: actual external normal-trust HTTPS/root/
  two built assets200, HTTP308, sanitized health12up, API401, raw/admin404.
  Thirteen internal ports tested externally are unreachable:5432,5672,6379,
  8080-8088,15672. This is sampled TCP reachability, not Azure NSG inventory.
- `py -3 -B infra/identity/check_public.py`: same-origin issuer/discovery/certs
  available; spoofed forwarding headers cannot alter issuer. Admin/master realm,
  management metrics/health, account console and raw paths return404.
- `py -3 -B infra/identity/check_public.py --client-ready` also passes: actual
  public PKCE login form and its static assets available, no credentials entered.
- Uploaded/executed bounded `.tools/verify-pr45-runtime.py` via known-host checked
  BatchMode SSH and sudo. Reads only selected current-release/container/edge
  metadata; no environment values, private credentials or raw access logs printed.
  VM current.json exactly71bbc5c; all12 containers healthy, delivery timer active,
  nginx syntax valid, query-free access logging retained, default /auth denial set.
  Keycloak host binding remains127.0.0.1:8081. Domain apps/frontend/gateway and
  RabbitMQ management are loopback only; PostgreSQL/Redis/AMQP are not published.

No authenticated browser session was automated and no user credential was read
or submitted. The user's observed login redirect is user-reported UI evidence;
the independent checks establish the network/protocol/deployment facts above.
Previously executed five-role authenticated acceptance is documented separately
under SCRUM-124; it is not claimed rerun by this task.

## Interpretation and architecture assessment

The browser login path is deliberately public through HTTPS Nginx. The actual
Keycloak container port, admin API/console, master realm and management endpoints
remain private/blocked. A login form being served by the identity provider does
not imply those administrative/internal interfaces were exposed. Public identity
endpoints still require patching, TLS, abuse controls and review; branding alone
does not reduce their security requirements.

Official Keycloak reverse-proxy guidance distinguishes public authentication/
resources from private administration/master access:
https://www.keycloak.org/server/reverseproxy#_exposed-path-recommendations

Recommended next change, not executed: provide a versioned LabSphere login theme
on the existing same-origin /auth entry. Style username/password, first-password
change, errors and MFA screens consistently; retain Keycloak-managed credentials
and authorization-code/PKCE. Test role login, required actions, invalid credentials,
refresh/logout, asset loading and private-path denials before promotion. Do not
edit bundled themes or rewrite every template unnecessarily. Source:
https://www.keycloak.org/ui-customization/themes

An application-owned username/password form could technically forward credentials
through a backend, but the straightforward Keycloak direct/password-grant design
is prohibited by current OAuth security guidance and adds credential-handling/
MFA complexity. Do not activate it to conceal the provider UI. Source:
https://www.rfc-editor.org/rfc/rfc9700.html#section-2.4

A backend-for-frontend is a separate possible architecture: server handles OAuth
code exchange/tokens and the browser uses a protected session cookie. It needs
CSRF/session controls, logout and expiry handling, safe credential storage for the
confidential client and integration tests. Standard BFF login still navigates the
browser to the authorization endpoint; it does not make all identity-provider
browser endpoints private. Proposal only, not installed. Source:
https://www.rfc-editor.org/rfc/rfc10017.html#section-6.1

## Changes, costs, recovery and next steps

Actual repository change: this new journal only. No runtime config, identity,
certificate, container, network, database, branch protection or password changes.
No paid resources added; existing VM/storage/network/ordinary Actions usage applies.
No functional rollback needed. Preserve existing TLS/PKCE/query-free logs and
private admin paths. Do not close /auth login routes without a replacement flow,
which would break existing users and password-change/MFA steps.

SCRUM-124 comment10163 records this actual verification and the proposed choices;
status retained In Review. `git diff --check` passes. This read-only assessment's
journal is local pending the next reviewed documentation change; no extra source
PR or CI/deployment was triggered solely for the assessment. Prior dirty journal
notes remain intact.

Record merge/deployment/boundary evidence on SCRUM-124; retain honest distinction
between successful deployment, protocol checks and visual acceptance. Theme/BFF
implementation remains a proposed follow-up, not a completed Jira deliverable.
