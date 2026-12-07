# Deploy PR #64 landing page and login theme during the Actions billing pause

Lahsen reported that his merge did not appear on the Azure dev IP. GitHub confirmed PR #64 merged at 11:48:49 Casablanca time. The ordinary timer recorded `DELIVERY_WAITING_FOR_MAIN_CI` because GitHub Actions refused to start the exact main run during the billing pause. The live application was still on PR #59.

## Commands and verification

| Command or action | Purpose and result |
| --- | --- |
| `git fetch origin main`, `git fetch origin pull/64/head`, `git diff --exit-code FETCH_HEAD origin/main`, and `git diff --check` | Verified the owner merge `bc41dd338ca379554aed6776b36c985e06d1dd48` exactly matches Sultan's reviewed tree `88afec3b66561cefb4c9bce9b4e80139e258744e`. |
| `gh run view 43203657473` and filtered Azure `journalctl` | Confirmed GitHub stopped the jobs before execution because of billing and the automatic timer was waiting for main CI. |
| `git worktree add --detach`, `npm ci`, `npm test -- --maxWorkers=2 --testTimeout=30000`, `npm run build`, lint, and format | Validated the exact merged frontend before deploying. All 226 tests across 31 files passed with 94.58% line coverage. The production build, lint, and format checks passed. |
| `py -3 -B -m unittest discover` for `infra/identity` and `infra/local` | Identity passed 23 tests. Local infrastructure ran 30 tests with four skips. |
| `git archive`, `scp`, `sha256sum --check`, and `tar` | Staged the accepted theme and identity scripts in a private VM directory, checked the archive hash, and removed its transport copies. |
| `check_login_theme.py --port 18082` | Passed real disposable Keycloak checks for login errors, password change, MFA enrollment and challenge, PKCE exchange, refresh, and logout. The fixture was removed. |
| `docker inspect`, the previous public identity checker, and backup metadata | Confirmed the live v3 theme already used the correct read-only bind and application realm. A restore-tested backup was available within the preceding 24 hours. |
| Temporary service via `systemctl start --no-block` | Paused the normal timer during deployment to avoid lock contention and submitted the exact merged SHA and reviewed tree to the temporary controller. |
| Filtered `journalctl`, image scan summaries, and Docker metadata | Confirmed application promotion at 12:02:38 Casablanca time. All eight running application images matched the merged SHA, passed Trivy, and reported healthy. The recorded previous release is PR #59. |
| Scoped theme asset swap and `docker restart --time 30 labsphere-dev-keycloak-1` | The first preflight stopped because the base Compose file belongs to the VM operator rather than root. Reused the running container instead of loading Compose again. Validated the existing read-only mount and recent verified backup, swapped only the mounted `login` directory, restarted the same container, and verified v4 against the public OIDC endpoint. Previous assets are stored under `/srv/labsphere/config/identity/login-theme-before-pr64-nb1odc1k/login`. |
| `systemctl start labsphere-delivery.timer` and public edge smoke test | Restored normal polling. HTTPS, redirect, asset and private-port checks passed, and the public health endpoint returned all 12 services up. |
| Chromium at 1440 px and 390 px, plus `check_public.py --client-ready --theme-ready` | Verified the new public landing, role section, **Se connecter** navigation, native Keycloak form, v4 stylesheet, and laboratory photo at the public IP. |
| `find <exact-private-stage> -depth -delete` | Removed the staged bundle after verification, retained the v3 rollback snapshot, and confirmed the normal timer remains enabled and active. |

The repository's v4 public checker still searched for the old v3 color `#087f73`. Corrected the operator copy to expect v4's `#0f7a6b` and fetch its laboratory photo. The correction is available in the isolated workspace and does not change the deployed application tree.

## Cost and recovery

The rollout uses the existing VM, pinned images, PostgreSQL, and Keycloak. It adds no Azure resource or GitHub Actions spend. The application controller retains the previous image manifest for rollback. The separate Keycloak asset update retains the old v3 theme directory and rolls it back if the new public checks fail. The operator path reuses the selected realm and read-only mount, with no identity credential or role edits. The live browser test stops at the sign-in form. Role-specific navigation was exercised by the frontend tests.

[PR #64](https://github.com/LahsenAitOiahmane/LabSphere/pull/64) · [Billing-blocked main CI](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/43203657473)
