# Deploy PR #49 and verify maintenance and calibration on Azure

Date 2026-11-08 (Africa/Casablanca).

## Owner report and accepted source

The owner reported merging the PR and sending the developer note. The note delivery is
owner-reported. `gh pr view 49` independently confirmed the merge at 18:13:36 UTC
(19:13:36 Casablanca). `git fetch origin main` confirmed main at
`aeba164c92e4ed91e4f8073a262cd844307ecd10`. `git diff --exit-code` confirmed its
tree equals reviewed PR head `d18591dc2f393bfcfbe77bdc8ad97c986cec2e65`.
`gh run view 42508913732` confirmed all four exact main CI jobs passed.

## Executed controller update

- Used known-host-checked SSH and `systemctl show` to find a build already in flight
  under installed controller blob `722e59f879d5611cccdaa98dc8809bb1e11966fc`.
  Stopped the delivery timer for the installation window and let the service finish.
  Its rollout failed and automatically restored `315bad3`. The platform was healthy
  on that previous release before the controller change.
- Extracted `infra/delivery/delivery.py` byte for byte from the accepted commit, checked
  its syntax, and staged it with SCP. Verified Git blob
  `a856856597d0c362f96eff4ab5a6e2a3fa48994b` again on the VM. Preserved the previous
  controller at `/opt/labsphere-delivery/delivery.py.before-pr49` and atomically replaced
  the installed file with root ownership and mode 0700. The VM's runtime profile,
  credentials and systemd unit files were not modified.
- Preserved the failed attempt's build log, Compose manifest and retry marker under
  the exact accepted release directory in `before-pr49-controller/`. Moved only that
  retry marker to permit an immediate corrected retry. The normal backoff policy
  remains configured. Started the timer and queued the existing delivery service.
- Confirmed `DELIVERY_HEALTHY aeba164c92e4ed91e4f8073a262cd844307ecd10` in the journal,
  oneshot exit status zero, and timer active. Removed the staged copy from the Azure
  user's home after verification.

## Executed release and network verification

- `.tools/verify-pr49-live.py` streamed over SSH as a read-only probe. Verified all
  eight running application image IDs and revision labels against `current.json` and
  their successful scan summaries. All 12 containers were healthy. The previous
  release remains `315bad3` in delivery state.
- Inspected selected runtime metadata. Maintenance and calibration have their own
  private PostgreSQL JDBC URL, service role and read-only secret mount, plus the fixed
  equipment service origin. PostgreSQL `psql` queries using each service identity
  confirmed Flyway V1 succeeded as `svc_maintenance` and `svc_calibration` respectively.
  The gateway has both private upstreams and received HTTP 200 on both readiness paths.
- Executed `py -3 -B infra/identity/check_public.py --theme-ready` and
  `py -3 -B infra/edge/check_public.py` from the workstation. Both passed. Root and
  assets were reachable via trusted HTTPS, HTTP redirects, public health showed 12 up,
  PKCE/theme endpoints remained reachable and internal ports were unreachable.
  Five maintenance/calibration paths returned 401 without a token, even with a spoofed
  forwarded user header.
- Started the existing `labsphere-postgres-backup.service` after promotion. Its
  isolated restore test passed for `cac`, `keycloak` and `postgres`. Verified backup
  set `20261108T182949Z-51b21cd6` at 18:30:09 UTC (19:30:09 Casablanca). No live restore.
- Jira comment 10180 on SCRUM-76 records the delivery and remaining authenticated
  HTTPS smoke check. Comment 10181 on SCRUM-82 records the shared deployment evidence
  for the two services. The domain stories retain their separate acceptance work.

## Remaining signed-in check and rollback

The synthetic QA account still requires a first password change. Checked only its
required-action metadata. The application credential file and passwords were not
read or changed. Prepared `.tools/check-pr49-authenticated.py` and requested that
the owner run it privately with their app sign-in. It performs read-only HTTPS
calls, keeps credentials and tokens in memory and logs only pass/fail markers.
The signed-in check is pending, so SCRUM-76 remains In Review.

The retained controller backup and previous Compose release support application
rollback. A database restore is a separate operation. No Azure resources or new
pricing were introduced. Existing VM, disk, backup retention and CI usage apply.
