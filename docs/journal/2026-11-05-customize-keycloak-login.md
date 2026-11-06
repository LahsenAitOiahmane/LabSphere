# Customize the existing Keycloak login for LabSphere

Date: 2026-11-05, Africa/Casablanca. Jira SCRUM-126, S1/id15, E2/SCRUM-59.

## Authorization and design plan

User explicitly selected the recommended existing-login customization. Apply the
frontend-design skill to the established LabSphere laboratory/equipment identity,
not an unrelated visual redesign. Preserve native authentication forms/actions,
PKCE, required password changes, MFA, roles, private administration and TLS.

Design tokens: teal #087f73/action and #076b61/hover; ink #15252a;
muted #526477; background #f3f6fa; white #ffffff with border #e0e7ee.
Use the application's IBM Plex Sans when self-hosted, with system sans fallback;
do not fetch third-party fonts or scripts. Responsive centered form, generous
spacing, readable native labels/errors and visible keyboard focus. Header uses
the app's LabSphere wordmark and teal calibration mark. Keep explanatory text short and
use inherited Keycloak form markup for accessible behavior on every screen.
Review against brief: match existing app colors and branding; avoid a new
marketing hero, animation, unrelated typeface or credential-collecting React form.

## Actual initial discovery

- Read AGENTS.md, frontend design skill, existing CSS/equipment login, accepted
  identity/operator helpers, Compose/local safeguards and current realm import.
- `git fetch origin main; git merge origin/main --no-edit`: normal merge of
  accepted PR45 into lahsen; preserve two pre-existing journal changes. No main
  push or developer branch rewrite.
- SSH identified/read-only copied the pinned running26.8 themes JAR to inspect
  real inherited template/properties/resources. Parent keycloak.v2 uses native
  PatternFly5 forms; themes can override resources without copying login forms.
  No private state, password or MFA secret accessed.
- Searched Jira for related theme/login work; no dedicated branding story found.
  Created SCRUM-126 under SCRUM-59, assigned Lahsen, S1/id15 confirmed; transitioned
  In Progress. No sprint started/closed/renamed. Account/production tasks remain
  SCRUM-124/125.
- Read official theme inheritance/caching/resource guidance:
  https://www.keycloak.org/ui-customization/themes

## Planned implementation and verification (not yet execution claims)

Version a child login theme and read-only mounts for fresh local/Azure setups;
use a bounded operator installation for existing Azure realm settings. Back up
and isolate delivery around any Keycloak restart; retain native forms and only
change the cac login theme. Validate pinned-image rendering and login, errors,
required password change/MFA in disposable fixtures without team credential resets.
Review desktop/mobile visually; verify public HTTPS/private boundaries/12 services.
Document exact installation, cleanup/rollback, actual results and source CI below.

No new paid resource expected. Existing VM/storage/network and normal CI usage
apply. No blanket database restore or volume deletion as cosmetic rollback.

## Actual implementation

- Child theme under infra/compose/keycloak/themes/labsphere/login inherits
  keycloak.v2. Only local CSS, calibration SVG/favicon, footer and French/English
  message bundles are overridden. Native login/password/OTP/error templates and
  scripts are inherited. Font weights400/500/600 copied from the existing locked
  @fontsource/ibm-plex-sans5.3.0 package, with its full SIL OFL license; no CDN.
- CSS uses the existing app palette,44px controls,16px inputs, visible focus,
  reduced-motion handling, responsive layout and local assets. Versioned final
  stylesheet labsphere-v3.css prevents earlier development CSS being reused from
  browser caches. Real visual review found native container horizontal padding
  narrowing desktop forms and display:block ignoring mobile grid gaps; explicit
  padding0/display:grid resolves both. No native error or MFA UI is hidden.
- Both local/VM Compose definitions mount only this theme read-only. The local
  helper permits the exact theme directory, preserving its existing refusal of
  arbitrary/writable binds. Fresh realm import selects labsphere and fr/en;
  existing realm import is not forced or volumes deleted.
- install_login_theme.py bounds existing Azure changes to the theme mount/assets
  and four cac appearance/localization fields. Preserves unrelated languages,
  environment, clients/roles/users, secrets, ports and private master realm.
  Root-private snapshots and failure handling retain matching realm/assets.
  It uses the already reviewed temporary service-operator context, not a human
  administrator password reset or MFA removal. Normal application CD never runs it.
- Fresh install-azure.py copies the fixed reviewed bundle before dependency
  recreation. check_public.py --theme-ready validates actual public brand/CSS/
  font/logo resources as well as existing issuer/private-path protections.
- Removed database/provider implementation wording from the frontend sign-in
  entry and unavailable-connection message, keeping the same login behavior.
- Added actual disposable native-form acceptance to hosted Platform safety before
  local dependency tests. No scan threshold or existing required check disabled.

## Actual tests, problems and resolutions

Commands:

```text
py -3 -B -m unittest discover -s infra/identity -p 'test_*.py'
py -3 -B -m unittest discover -s infra/local -p 'test_*.py'
npm ci --ignore-scripts
npm test
npm run typecheck
npm run lint
npm run format:check
git diff --check
```

Identity23 tests pass. Local26 tests pass with4 Windows-only environment skips;
Linux checks run in hosted CI. Frontend41 tests pass, reported coverage100%
statements/functions/lines and96.3% branches; typecheck/lint/format pass. Initial
targeted test invocation exercised only9 tests under the global coverage gate and
therefore failed aggregate coverage; it was replaced by the full suite. First
full attempt also exposed stale workspace node_modules missing accepted
keycloak-js. Locked npm ci restored dependencies without lockfile edits; full
suite then passed. npm reported13 moderate issues, no blind/force dependency fix;
normal High/Critical security gates remain required.

Local Docker Desktop Linux engine was unavailable (pipe absent), so no false
Windows container-test claim. A reviewed source tar was copied by BatchMode,
IdentitiesOnly, known-host checked SSH/SCP to a separate VM home directory. Ran
sudo python3 -B .../check_login_theme.py --keep-preview using the pinned26.8 image,
separate loopback18082/H2 tmpfs realm and generated dummy credentials. No app
secret mounts/networks, human credentials, roles or live records used.

The fixture initially failed for three test-driver assumptions, all corrected
without weakening actual authentication:

1. Keycloak sets Secure cookies even on trustworthy browser loopback contexts;
   Python CookieJar omitted them on HTTP, causing400 cookie errors. The fixture
   adapter now emulates browser behavior only for canonical unprivileged
   http://127.0.0.1:port. Remote origins, HTTPS Azure, missing/privileged ports and
   userinfo are rejected by dedicated boundary tests. No production HTTP/TLS or
   cookie setting changed.
2. Required-action priority belongs to Keycloak, so MFA enrollment can precede
   password change. The driver now dispatches native forms in their actual order.
   Its hidden totpSecret is raw text, distinct from the displayed Base32 encoded
   value; OTP generation now uses the native raw representation in memory.
3. OTP replay protection rejects immediate reuse after enrollment. The second
   login waits for a fresh30s time step instead of disabling that protection.

Actual complete fresh-fixture result:
DISPOSABLE_THEME_LOGIN_ERRORS_PASSWORD_CHANGE_MFA_ENROLLMENT_CHALLENGE_PKCE_REFRESH_LOGOUT_PASSED.
This covers wrong password feedback, initial password change, MFA enrollment,
PKCE/state/code exchange, refresh/logout, fresh subsequent login, incorrect OTP
rejection and correct fresh OTP success. No credential/token/seed/HTML response
was printed or exported. One inspected fixture credential was read only into its
private operator process from that disposable container's import, never output.
All named preview containers were stopped/removed, with no app-volume cleanup.

## Actual Azure operation and validation

Started existing backup service before changes:
`sudo systemctl start --no-block labsphere-postgres-backup.service`.
Set20261105T192611Z-7b879488 passed isolated restore of cac/keycloak/postgres and
master OTP verification at19:26:30UTC in16.27s. Existing retention policy applies.

Uploaded exact reviewed theme/operator source into a separate home-directory tree
and invoked install_login_theme.py with sudo. Its initial path guard refused the
existing keycloak dependency directory owned1000:1000, before restarting services
or changing theme settings. After verifying its exact path, ownership and0755
mode, `sudo chown root:root /srv/labsphere/deploy/dependencies/keycloak` changed
only that directory's owner, not recursively its children or other dependencies.
This gives the new operator-managed theme parent expected ownership; mode remains
0755 and existing readable imports/entrypoint remain available.

The first successful installation saved root-private snapshot
/srv/labsphere/config/identity/login-theme-before-1793907867355482368,
then printed public-boundary/theme-assets success, temporary-client removal and
LABSPHERE_LOGIN_THEME_INSTALLED. It briefly restarted only Keycloak, configured
cac's theme/locales, and restored delivery polling. The final mobile spacing
refinement is recorded with its exact final installation outcome below.

Independent bounded verify-theme-live.py reads selected container/DB/file metadata,
not environment secrets or raw logs. It confirmed:

- Twelve healthy containers, delivery timer active; application release remains
  accepted71bbc5c6392f55b466ca1e542a44cd8ec0211967. Theme installation is a separate
  authorized operator action, not an unmerged application image promotion.
- cac loginTheme=labsphere, defaultLocale=fr, internationalization enabled;
  master login theme remains its default. Existing master OTP count1 preserved.
- Zero temporary operator clients. Theme mount is read-only at
  /opt/keycloak/themes/labsphere from the fixed root-managed dependency directory.
- External check_public.py --theme-ready passes normal trusted HTTPS, brand and
  all custom assets; the existing edge probe passes root/assets200, HTTP308,
  fresh12up, API401, blocked admin/raw routes404 and13 unreachable internal ports.
- Post-install backup20261105T194706Z-dcee7515 passes isolated three-database
  restore/OTP verification at19:47:22UTC in14.1s. No live restore occurred.

## Browser review and cleanup

Used supported browser controls to load the public application, click its actual
Se connecter action and observe the new native LabSphere login on the same HTTPS
origin. Switched English/French through the native language selector. No human
password, OTP or credential form submitted in the public browser.

Desktop rendered the544px form with locally loaded font/brand, readable native
labels, password visibility button and French footer. Mobile viewport390x844
showed document width390 (no horizontal overflow), visible sign-in button and
responsive language control. The hidden-browser viewport override did not affect
rendering until its preview was visible; measurements confirmed the actual size
before calling it a mobile test. The final mobile spacing refinement/viewport
reset and screenshot evidence are recorded below before task completion.

A task-owned hidden SSH process forwarded only loopback18082 for disposable
preview; its recorded PID18556 was checked as ssh and stopped. No Azure port/NSG
rule added. Earlier public-theme assets and temporary preview files are non-secret;
ignored tool archives/JAR/scripts are not staged. Source/runbook/tests are reviewed
through owner-controlled PR; no main merge by the agent.

## Rollback, costs and remaining acceptance

Root snapshots retain the exact prior override/theme and selected realm fields.
Revert appearance fields through private administration before restoring matching
assets/mount and restarting only Keycloak. Preserve accounts, MFA, clients, logs
and database/audit history. If reverting the parent directory's ownership is
needed, first review current operator assets; previous owner was1000:1000,0755.
Never restore an old DB blindly or remove application volumes for theme rollback.

No paid Azure resource/domain/registry/licence added. Existing VM, backup storage,
network and ordinary CI minutes apply; temporary test containers use existing VM
capacity and are removed. App-user production replacement remains SCRUM-125.
Pending source CI/owner design acceptance should leave SCRUM-126 In Review rather
than falsely Done. Normal merge remains exclusively the owner's decision.

## Final live theme and visual checkpoint

Final labsphere-v3.css installation succeeded, snapshot
/srv/labsphere/config/identity/login-theme-before-1793908338705963419.
Again public theme/PKCE checks passed and TEMPORARY_RECOVERY_CLIENT_REMOVED was
observed. Source v3 explicitly keeps the inherited container as a grid on mobile,
giving a measured28px header/card gap. No authentication policy changed.

Final actual mobile browser measurement:390px viewport/document width,28px gap,
sign-in button bottom572px within844px height. Native language switching and
show/hide password toggle worked. Keyboard Tab moved from username to password
with visible focus; password visibility returned to masked. No public credential
submitted. Temporary viewport override reset; normal visible side panel returned
to722px, main500px, with ordinary vertical scrolling. Earlier wide desktop
measurement was1280px/main544px. Do not describe the final side-panel screenshot
as a fixed1280px capture.

Blank-form screenshots, without URL bars, credentials or MFA seeds, are versioned
under docs/reports/login-theme/2026-11-05-desktop.jpg and2026-11-05-mobile.jpg.
The desktop file is the normal722px side-panel view and may require vertical
scrolling to see the whole footer; mobile shows the whole form. Agent-created
preview/duplicate tabs closed; the final live login tab retained as a deliverable.
Browser validation completed before continuing repository/Jira work.

Final independent metadata still reports12healthy, active timer, read-only theme
mount, cac labsphere/fr, master default theme/OTP1 and zero temporary admin clients.
Requested another normal post-refinement backup/isolated restore; exact completion
and required source CI are recorded below/PR/Jira after they finish. No app image
or main ref promoted by this task; matching frontend wording follows owner merge.

## Final exact-source CI, backup and Jira handoff

PR46 https://github.com/LahsenAitOiahmane/LabSphere/pull/46 is OPEN on exact source
f340bbc85cef5a8047f8c24b09d53f9a8c3b6f8e. All four required checks succeed in
PR CI42098997575 and push CI42098984315: Backend quality, Frontend quality,
Platform safety and Secret scan. Jira metadata/linkage42098997569 also succeeds.
The new real disposable native-login/password-change/MFA check succeeds in hosted
CI on the final v3 bundle, beyond the earlier VM fixture result. No skipped
security gate, lowered threshold, automatic merge or extra source change after CI.

Final post-refinement backup20261105T195734Z-1f6c9238 passes isolated restore of
cac/keycloak/postgres and master OTP at19:57:50UTC in14.15s. Rechecked12healthy,
timer active, cac labsphere/fr, master default/OTP1, zero temporary clients AND
zero corresponding service users. A supplemental shell-quoted read-only metadata
query initially failed SQL parsing; rerunning it through the existing bounded
Python argv wrapper corrected quoting without a DB change or secret output.

SCRUM-126 comment10164 records actual implementation/validation, screenshots,
operator-vs-application deployment boundary and remaining owner review. The issue
is In Review in S1/id15; final CI/restore evidence is added as a follow-up comment.
No other story falsely marked Done. Source PR is attached to this task. Existing
production identity replacement remains SCRUM-125, not completed by visual work.

These final run-result notes are a local journal-only checkpoint after the
passing source submission, also recorded in PR/Jira. Version with the next reviewed
documentation change rather than recursively rerunning CI solely to include its
own completion. Substantive source/runbook/journal/screenshots are already in PR46.
Next: owner reviews the live design and merges PR46 to version the source and
roll out matching frontend text through normal main CI/CD. Login theme is already
live; no additional human password/token/MFA input is needed for this installation.
