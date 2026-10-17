# HTTPS, service health and developer handoff — 2026-10-17

Africa/Casablanca. Work in progress; outcomes below are updated after execution.

## Request and authority

Synchronize developer branches to accepted main without losing work; implement
trusted HTTPS, keep internal services private, add a sanitized `/health` interface,
and verify developer readiness. Owner explicitly authorized Let's Encrypt IP
certificate registration/Subscriber Agreement, no email submission. Main remains
owner-merge-only; this task does not authorize the agent to accept its own PR.

## Actual execution and baseline

- `git status --short`, `git fetch origin`, `git log -1 origin/main`: inspected
  checkout and accepted main `96f74ce984d7e80faedc436e04f21f3b36bc33e4` (PR22).
- `git diff --quiet origin/anas eeaf5c61f0daa2189e4340511e6186bddfe44271`:
  exit 0; Anas has no independent content relative to the prior main.
- `git diff --quiet origin/lahsen origin/main`: exit 0 before new work.
- Read edge configuration/install/tests, frontend shell/styles/tests and CI.
- Read-only SSH checks: nginx serves HTTP80, Docker bindings are loopback-only,
  all 12 existing containers healthy; no443 listener or Certbot yet.
- Three pre-existing untracked journal files are preserved.

## Design plan and review

Frontend-design skill used to preserve the established lab-register identity.
Palette: ink #15252a, paper #ffffff, canvas #f5f7f8, teal #087f73,
amber #895000, failure red #a32323. IBM Plex Sans throughout, existing 32px heading
and 16px body. Left-aligned shell, then one register with service/status columns;
not a collection of decorative metric cards. Navigation -> heading -> timestamp
and refresh -> fixed service rows -> privacy/limitations note. Review: avoid generic
"all systems operational" marketing, opaque green dots and raw diagnostics. Text
states and freshness are essential; unknown is not success. No animation needed.

## Implementation / validation

Implemented: root-owned fixed-list Docker-health collector, atomic sanitized
JSON served by nginx, unprivileged SPA reading same-origin JSON. No Docker socket
in web containers, query-driven probes, logs, secrets, IPs or raw Actuator output.
TLS1.2/1.3 with automated short-lived IP certificate renewal and HTTP redirect;
ACME challenge remains HTTP-accessible. Source changes require owner merge.

### Actual branch and VM execution

- `git commit-tree` created two-parent Anas merge5378590065bee8d8a411368ad2eba4f97db7bd31
  from746ff35 and main96f74ce, using accepted main's tree after equality proof.
  `git push --atomic` non-force advanced sultan/mohamed to96f74ce and Anas to5378590.
  All three `git diff --quiet` returned0; prior Anas remains ancestor. Owner bypass
  messages expected under per-branch restrictions; rules were not weakened.
- `git merge origin/main --no-edit` brought accepted main into local lahsen.
- Strict known-host SSH with the existing Downloads key; no private key read/logged.
  `snap install --classic certbot`: verified publisher certbot-eff, version5.8.0.
- Reviewed edge files transferred to `/tmp/labsphere-tls-health.ZmG3kPWY`; line endings
  normalized mechanically in staging. HTTP bootstrap installed, backup
  `/etc/nginx/labsphere-before.OruBdvJK`; webroot `/var/lib/letsencrypt` root-owned.
- Owner-approved `certbot certonly --non-interactive --agree-tos
  --register-unsafely-without-email --preferred-profile shortlived --webroot
  --webroot-path /var/lib/letsencrypt --ip-address 172.208.106.244
  --cert-name 172.208.106.244 --dry-run` passed. Same command without dry-run issued
  trusted certificate; no staging certificate installed. Issuer Let's Encrypt YE1,
  SAN IP172.208.106.244,17Oct16:10:33UTC–24Oct08:10:32UTC (~160h).
- `install-health.sh`, `install-renewal.sh`, `install.sh --https`: root-owned
  collector/systemd timer, validated reload hook, TLS config; backup
  `/etc/nginx/labsphere-before.eFg3NssP`. Existing80/443 NSG rules unchanged.
- `certbot renew --dry-run --run-deploy-hooks` passed including nginx parse/reload.
  Hook writes nginx success diagnostics on stderr; Certbot exit0/all renewals
  succeeded, not an actual deploy-hook failure.
- Snap renewal schedule02:16/22:54UTC can miss this auto-shutdown VM. Added persistent
  six-hour daytime checks plus startup catch-up with `--no-random-sleep-on-renew`;
  `systemctl start labsphere-cert-renew.service` passed; next18:04:09UTC at this check.
  Snap renewal and own renewal/health timers enabled/active. No shutdown changes.
- `systemd-analyze verify` health units passed. Runtime directory0755/root,
  status0644/root and collector0644/root; Docker remains outside web containers.
- `python -B infra/edge/check_public.py` from Windows outside VM passed normal
  system-CA/IP validation: HTTPS UI/assets200,HTTP308, JSON fresh12up, API401,
  raw admin/realm/Actuator/Swagger404.13 raw ports8080–8088/15672/5432/6379/5672
  unreachable. All12 Docker containers healthy. No restart/deploy of apps yet.
-11 edge/collector unit tests passed; pinned real nonroot/no-network Nginx TLS
  parsing with disposable self-signed fixture passed on VM. No test key retained
  or served. Delivery timer remains active.

### Source validation problems and resolution in progress

Frontend typecheck initially caught a deliberately invalid fixture constrained by
literal ID types; widened fixture IDs, not production validation. Subsequent
typecheck/lint and build passed. Default Windows Vitest fork workers timed out
before tests ran. A concurrent thread-pool retry collided with coverage temp files;
that run is invalid and not counted. Re-running one thread pool alone with the
same unchanged80% thresholds, and using independent Linux CI for confirmation.

### Jira execution

Created SCRUM-120 (HTTPS/health handoff), In Progress, epic58. Broader99 moved to
In Progress, title allows IP certificates; comment10092 records actual TLS proof
but leaves OIDC/DAST unfinished. No fake Done or blanket feature completion.

## Cost

No new Azure resources planned. Let's Encrypt certificates have no fee. Existing
VM/storage/IP charges continue, with minor CPU/disk/network use for checks/builds.
No paid DNS, managed certificate service, AKS, ELK or SonarQube provisioned.

## Rollback / cleanup / next steps

Keep nginx's root-only backup and prior running containers; validate before reload.
Do not reset or force-push branches. Revert source via reviewed PR if needed.
Never remove persistent Docker data or certificate keys as routine cleanup.
Record actual certificate lifetime/renewal, endpoint checks, CI/PR and Jira evidence
before handoff. Existing auto-shutdown and SSH-source restriction remain explicit
operational caveats, not silently changed by this task.
