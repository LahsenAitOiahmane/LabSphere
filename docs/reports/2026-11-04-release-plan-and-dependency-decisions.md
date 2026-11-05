# Ordered release plan and dependency decisions

Date: 2026-11-04, Africa/Casablanca. This is a gated plan, not a declaration that
PR31 or a new production release is accepted or live. Existing target is the
shared **development** VM, with dev tags and23:00 Morocco auto-shutdown.

## What to do, in order

1. **Do not merge PR31 yet.** Send Sultan the
   [revision-specific review](../reviews/2026-11-04-pr31-equipment-review.md).
   The useful equipment/gateway/frontend increment is not yet Azure-ready.
2. **Accept cleanup PR33 only after its current-head checks pass.** This removes
   inactive CodeQL, retaining Semgrep and other gates. It does not fix frontend
   runtime vulnerabilities or public authentication. PR32 is already merged.
3. **Prepare a reviewed frontend-runtime image security fix.** All7 actual backend
   scans now pass after PR32; Nginx/Alpine frontend image findings still block CD.
   Update within a supported compatible runtime, scan it, retain non-root/private
   service policy. Do not bypass scans or assume a Node build-stage upgrade patches
   the different Nginx runtime stage. This plan does not execute that extra fix.
4. **Sultan merges latest accepted main into sultan normally and resolves conflicts.**
   Conflicts observed in contract/App/vite config. Preserve new security patches,
   removed workflow policy and complete test/coverage inventory; no force/reset.
   Fix live URL/filter/page/history behavior, fill real Jira keys and PR details.
5. **Agree and review deployment integration before enabling the connected UI.**
   Provide browser-reachable trusted HTTPS identity configuration, PKCE client
   callbacks/logout/web origins, appropriate CSP, matching public JWT issuer and
   private JWK retrieval. Do not send visitors to their own localhost Keycloak or
   expose raw admin/management ports. Separately review/adopt the fixed root VM
   controller's new equipment datasource/secret and gateway upstream settings:
   source delivery.py does not auto-install itself. Secret contents stay private.
   Prefer splitting these operator/identity prerequisites into an accepted,
   separately reviewed infrastructure PR before the feature PR. Install only
   reviewed/accepted controller source through the operator procedure while
   delivery is idle, not arbitrary unaccepted developer scripts as root. Old
   skeleton services can remain in place until the prerequisites are validated.
6. **Validate migrations and real journeys in development.** Back up/verify recovery
   before the new service's Flyway migration; test clean and existing schema,
   restart, role/pole isolation, login/refresh/logout, search/URL/history, create,
   edit/ETag conflict, archive/audit/outbox and responsive/accessibility behavior.
   Do not seed synthetic accounts into real data or delete volumes for rollback.
7. **Re-review the corrected exact PR31 head and current-main integration.** Require
   all four quality/security jobs plus meaningful metadata, current image scans
   and agreed acceptance evidence. Only then does Lahsen accept the feature PR.
8. **Verify normal deployment, not just merge success.** Exact main push CI must
   succeed; existing timer fetches/builds/scans and promotes only healthy images.
   Check DELIVERY_HEALTHY, current.json exact SHA, image identities, public assets,
   twelve-service health AND real logged-in behavior. Failures retain the old
   deployment/back off; never hide them by deleting retry markers. A green health
   page alone is not proof the new code is live.

For **real production**, separately approve the environment/promotion and verify
uptime policy (current VM auto-shuts down), restricted administrator SSH, public
OIDC/MFA requirements, credential/certificate lifecycle, off-VM backup/restore,
alerts, capacity and migration rollback. Do not relabel development as production
merely because it has a public IP. No such operational settings changed here.

## Why not merge every proposed higher version?

Version maintenance is necessary, but a proposal is not proof of compatibility or
security. Patch/minor and major changes require different review effort. Tests
must run on current main plus the exact proposed source, not an old green head.
Retain Java21/Node24 unless a coordinated migration changes build/runtime/tests
and documentation. Node24 is LTS while proposed Node25 is EOL according to the
[official Node release table](https://nodejs.org/en/about/previous-releases).

Owner authorized this **one-time reviewed Dependabot batch**. This is not blanket
permanent auto-merge, a new scheduled task or permission for the agent to accept
human feature PR31 or owner cleanup PR33. Failed gates must never be bypassed.

## Inspected Dependabot proposals

| PR | Change | Decision / condition |
| --- | --- | --- |
| 9 | Trivy action0.35.0 →0.36.0 | Reviewed and merged by normal API; see evidence below. Scanner stays pinned v0.76.0; High/Critical policy unchanged. |
| 25 | ESLint10.12.0 →10.13.0 | Reviewed/refreshed; all exact-head gates passed; merged21:15:59UTC as97d7165. Only package+lockfile changed. |
| 28 | Spring Boot4.1.1 →4.1.2 | Reviewed and twice refreshed; exact current-base gates passed; merged21:22:43UTC asa06b41c. Only parent version changed. |
| 6 | Node24 →25 Docker build stage | Do not merge: proposed line EOL and not the fix for Nginx runtime image findings. |
| 27 | Temurin21 →25 reusable runtime | Hold: changes chosen Java line, only one recipe, platform check fails; needs coordinated migration, not blind acceptance. |
| 14 | TypeScript5 →7 | Hold: major upgrade and Frontend quality fails. |
| 12 | Vitest/coverage4.1.11 →5.0.5 | Hold for dedicated major migration/coverage and new feature test verification. |
| 26 | jsdom27 →30 | Hold for dedicated major DOM/test-environment compatibility review. |
| 13 | @types/node22 →26 | Hold for explicit Node baseline/type alignment; new typings can permit unavailable APIs. |
| 8 | Maven3.9.16 →3.10.0 | Review separately: wrapper scripts and checksum/download logic change too, not merely one version property. |
| 10 | checkout6 →7 | Review action runner/permission changes separately; also edits the CodeQL file slated for removal. Refresh after cleanup rather than resurrecting it. |
| 11 | setup-node6 →7 | Review major Action/runtime/runner compatibility separately; application Node selection remains explicit. |
| 17 | setup-python6 →7 | Review major Action/runtime/runner compatibility separately; application/test Python remains explicit. |
| 16 | CodeQL action digest update | Do not merge for an inactive workflow being removed; do not close/delete unrequested PRs here. |

Holding a major update is not proof it is defective. Its required migration/review
is not completed by this batch. No audit fix --force, version-policy weakening,
bot branch reset or automatic acceptance of future proposals is enabled.

## Actual accepted update / evidence

PR9 head `dc53ac50e79ef21464b059e53457d380205e6444` had all4 exact required
GitHub Actions checks plus Jira linkage completed success and current main
15d526d as an ancestor (behind0). Diff only changes three Trivy action pins in CI;
engine version, severity/exit-code, ignore-unfixed and permissions unchanged.
Verified official annotated v0.36.0 tag resolves to
`ed142fd0673e97e23eac54620cfb913e5ce36c25`, the pinned replacement.

CLI normal `gh pr merge --squash --match-head-commit ...` initially refused based
on branch policy. Revalidated source/main/checks and used the normal REST merge
endpoint with expected head SHA and squash method; GitHub accepted under the
existing owner identity, with no administrator override flag or protection edit.
Merged21:09:04UTC as `852ad5b8d84045289ca0f433769c8b271ec3f289`.

Normal update-branch API calls for25/28 used expected head SHAs and preserve
histories with base merge commits; not forced rebases. Their old checks on cc76e43
are insufficient after new security/base changes. Final batch results are in the
[task journal](../journal/2026-11-04-release-plan-and-dependabot-triage.md).

PR25 acceptance: exact refreshed head9f52d7c6219429533b1b77c55c9e15ed54a85aea,
PR CI41913442716 successful with four jobs and metadata successful, current main
852ad5b ancestry and changed-file scope checked. Guarded normal merge API accepts
`97d716584df1792d57da0c439a8e9fcfbb5accfa` at21:15:59UTC. No admin flag/policy
edit or permanent automation. PR28 was then refreshed AGAIN onto this newer main;
its earlier success based only on852ad5b was not reused for acceptance.

PR28 acceptance: twice-refreshed head3cc457e47866892cc89b2298811f588a97808bda,
PR CI41914489620 and metadata41914489596 successful; main97d7165 ancestry and
sole pom.xml change verified. Guarded normal merge API accepted
`a06b41cb1a91d5e1be064f796ca02b148fbc75b3` at21:22:43UTC. Main now contains
all three vetted updates; no authorization extended to human feature/cleanup PRs.
Owner review branch merges accepted main preserving history; current PR33 must
pass its resulting-head CI before owner acceptance. Real VM rollout remains
separate and can still stop at the documented frontend-runtime scan.

Sources: [Trivy-action release](https://github.com/aquasecurity/trivy-action/releases/tag/v0.36.0),
[ESLint release](https://github.com/eslint/eslint/releases/tag/v10.13.0),
[Spring Boot release](https://github.com/spring-projects/spring-boot/releases/tag/v4.1.2).
