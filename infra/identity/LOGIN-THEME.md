# LabSphere login theme

The `labsphere` child theme extends **keycloak.v2 in the pinned Keycloak26.8.0**.
It uses the frontend's teal calibration mark, palette and self-hosted IBM Plex
Sans400/500/600. French is the application realm default; English is selectable.
Existing supported languages are preserved during Azure installation.

The native username/password, password visibility, password change, MFA,
authenticator selection, validation/error and recovery templates remain inherited.
Only stylesheet, logo/favicon, localized branding and the supported footer slot
are customized. There is no React password collection, custom authentication
JavaScript, third-party font/script/CDN, password grant or iframe login wrapper.
Password rules, MFA, users, roles and client PKCE configuration are unchanged.
The private master realm's appearance/configuration is not changed.

## Files and design

`infra/compose/keycloak/themes/labsphere/login/` contains:

| File | Purpose |
| --- | --- |
| theme.properties | Parent, native stylesheet first, custom stylesheet second, local favicon and locales |
| footer.ftl | Supported footer-only extension; escaped localized text, no form/action override |
| messages/messages_fr.properties, messages_en.properties | LabSphere name, heading, sign-in label and institution/help text |
| resources/css/labsphere-v4.css | Split layout (laboratory photograph + form panel), app palette, native controls, visible focus, mobile banner and reduced-motion rules |
| resources/img/labsphere-lab.jpg | Local copy of the frontend laboratory photograph (`frontend/public/media/lab-hero.jpg`) |
| resources/img/labsphere-mark.svg | Same calibration icon geometry used by the frontend brand |
| resources/fonts/*.woff2 and OFL.txt | Three Latin weights from pinned @fontsource/ibm-plex-sans5.3.0, SIL OFL1.1 |

Since v4 (2026-11-12) the page is split: the laboratory photograph under the
application's deep green (#0b2321) on the left with a short French welcome and
the institution label, the native form on a white panel on the right. Below
1024px the photograph becomes a 176px banner above the form. Tokens match the
redesigned frontend: teal#0f7a6b, hover#0b6357, ink#121a18, muted#5b6763,
field border#cfd6d3, line#e3e7e5. Controls are at least46px tall, inputs16px,
no animation or remote assets. Native password/error/help text is not hidden.
The welcome text is decorative CSS content and stays French in the English
locale (the realm default is French); the form, errors and help stay localized.
Do not copy the whole upstream template just to change appearance; inspect
inheritance when upgrading Keycloak. Version asset filenames when changing
cached resources; leave production theme caching enabled.

## Local developers and fresh environments

Both local and VM Compose definitions bind only this theme read-only to
`/opt/keycloak/themes/labsphere`. The local helper allows only that exact source
in addition to its existing approved binds; writable/arbitrary mounts remain
refused. Fresh cac realm import selects the theme and French/English locales.
Existing realms are not overwritten by startup import. Use private local
administration to select the theme if a retained laptop realm predates this work;
do not delete developer volumes to reimport. No change to the local admin password.

## Tests

```bash
python3 -B -m unittest discover -s infra/identity -p 'test_*.py'
python3 -B -m unittest discover -s infra/local -p 'test_*.py'
# Starts/stops one separately named loopback-only pinned Keycloak/H2 fixture:
python3 -B infra/identity/check_login_theme.py
```

The real-container check uses only generated disposable fixture credentials,
tmpfs database and its own realm/client. It exercises themed login, bad-password
feedback, mandatory password change, MFA enrollment, PKCE exchange, refresh and
logout. It does not mount application secrets, join application networks, change
team accounts or print credentials/HTML/token responses. Container logs are off;
the labelled fixture is removed on success/failure. Native forms/behavior are
tested, not copied into mocks. Hosted Platform safety runs this before its
existing local dependency startup/persistence checks.

`--keep-preview` deliberately retains only the labelled temporary container for
visual review on loopback18082; stop its exact printed name afterward. No public
Azure port is needed. The fixture is not an application environment or real login.

## Existing Azure installation

This is an explicitly reviewed **operator** action, separate from normal main
application image delivery. A PR cannot automatically replace root operator
scripts or reconfigure the identity realm. Use the exact reviewed source tree:

```bash
sudo systemctl start labsphere-postgres-backup.service
sudo python3 -B /path/to/reviewed/infra/identity/install_login_theme.py
python3 -B /path/to/reviewed/infra/identity/check_public.py --theme-ready
python3 -B /path/to/reviewed/infra/edge/check_public.py
```

The installer refuses unsafe paths/mounts and active delivery, pauses/restores
the timer, snapshots the exact prior override/theme and selected realm appearance
fields root-private under `/srv/labsphere/config/identity/login-theme-before-*`.
It atomically installs the fixed read-only resource bundle, preserving existing
override/environment/ports/secrets. A supported bounded temporary service operator
restarts only Keycloak, then updates only cac's loginTheme/localization fields.
It requires the recent verified backup and existing master OTP, validates public
login/assets/private denials, removes/verifies the temporary client and preserves
human passwords/OTP. No administrator password or token needs to be provided here.

The normal fresh Azure installer also copies the reviewed theme before mounting
it. Do not run base-only dependency recreation on the existing Azure VM; always
include its existing azure-identity.override.json as described in README.md.

## Rollback and limitations

Before completing activation, errors restore prior realm appearance settings,
override and theme, recreate only Keycloak if required, and restore polling. If
temporary-operator cleanup fails after successful activation, retain matching
assets/settings and private evidence instead of leaving a realm pointing at
missing assets; finish temporary-client cleanup before another operator session.

For deliberate later rollback, use private administration to restore the four
fields in the exact root-private realm-settings.json snapshot, then restore its
matching override/theme and recreate only Keycloak. Inspect snapshots deliberately;
do not log whole private files or restore an old database over later work. Preserve
admin isolation, TLS, query-free logs, users, MFA, client configuration and data.

Look and feel does not conceal or replace the required public OIDC endpoints.
Administration/master/direct ports remain private. No new paid Azure resource,
identity service, registry, domain or licence. Existing VM/storage/network and CI
usage apply. Production CAC identities remain a separate SCRUM-125 prerequisite.

Execution/results: [task journal](../../docs/journal/2026-11-05-customize-keycloak-login.md).
Visual evidence (v4): [desktop split layout](../../docs/reports/login-theme/2026-11-12-desktop.jpg)
and [390px mobile banner](../../docs/reports/login-theme/2026-11-12-mobile.jpg).
Earlier v3: [desktop](../../docs/reports/login-theme/2026-11-05-desktop.jpg),
[mobile](../../docs/reports/login-theme/2026-11-05-mobile.jpg).
Upstream: [supported theme inheritance](https://www.keycloak.org/ui-customization/themes).
