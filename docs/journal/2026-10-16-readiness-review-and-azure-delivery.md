# Current review-story acceptance and Azure delivery preparation

Date: 2026-10-16, Africa/Casablanca. User approved two isolated negative Jira
tests, requested acceptance-based Done transitions, developer readiness review
and a main-triggered build/run pipeline on the existing Azure VM. No main merge
or teammate branch synchronization is executed until readiness and owner decision.

## Scope and initial findings

- Read AGENTS.md, generate-status-report skill plus full templates/JQL patterns.
  Report scope: current LabSphere review issues/S0 and developer audience, as
  requested. Offered Confluence publication and requested a destination space;
  no silent new Confluence page. Read azure-compute routing: this is an app
  delivery task, not VM creation; no bare-VM workflow or new VM provisioning.
  No azure.yaml/azd workflow exists or was requested, so do not introduce azd.
- Read Git status, CI, Dockerfiles, Compose/local operator READMEs, actual backend
  coverage/Semgrep test evidence and admin handover evidence. Some historic docs
  predate later validations; prefer latest evidence. Unrelated dirty journals
  and unpublished metadata changes preserved.
- Jira query project=SCRUM AND(status=In Review OR sprint=16): all results fetched,
  pageInfo.hasNextPage=false. In Review stories67/70/71/73/74; test task114 also
  In Review, no sprint.69 already Done. Read exact descriptions, not status alone.
- Latest remote lahsen272eeb7 CI PR38821960095 and push38821952315 success; optional
  CodeQL skipped, not a successful scan.71 acceptance is differential80% Java
  coverage on PR, not app deployment.73 approved bounded Semgrep replacement;
  70 requires deployed health200/JSON logs;74 requires a real OIDC JWT with roles.
- Read main protection: all4 required contexts strict/admin-enforced, peer
  approvals0, last-push/CODEOWNER mandatoryfalse, no force/deletion. Active owner
  branch rules and verified scoped Dependabot exception remain. Found stale
  .github/main-branch-protection.json still requesting peer approval; reconcile
  declarative source with actual approved live policy before handoff.
- SSH with documented key, BatchMode/IdentitiesOnly/StrictHostKeyChecking and10s
  connection timeout to azureuser@172.208.106.244: connection timed out, no remote
  command executed. Asked user to start VM/confirm IP. Do not assume it is merely
  stopped; auto-shutdown is historical context, not a verified current diagnosis.
- No repo Actions secrets/variables were listed. Azure CLI is unavailable here.
  Docker Desktop Linux engine is available; local runtime validation is possible.

## Delivery security boundary

User wants build execution on Azure VM for accepted main changes. A repository-
scoped general self-hosted runner is unsafe here: teammates can alter workflows
in their personal branches and target that runner. Labels/job conditions alone
are not a server-enforced main-only execution boundary. Official GitHub secure-
use guidance was consulted; no runner installed/registered or Docker privilege
granted to a workflow account. Do not add runner-IP firewall ranges casually.

Assess a fixed VM-side service polling only main after successful CI, building
the exact accepted commit and running bounded application containers with health
checks/rollback. No privileged PR execution; no main auto-merge. Needs private
repo read authentication, live host access, protected configuration and actual
application/image readiness proof. No host service or cloud role changed yet.

## Validation, mutations, costs and recovery

Actual test/acceptance/pipeline results are appended as executed. Initial read-
only checks do not prove deployment or complete S0. Additional Actions/Jira runs,
container images and VM build CPU/disk may consume current allowances/resources;
no paid services/VM size/NSG change authorized or performed by these checks.
Do not destroy dependency volumes, reset main or discard developer work. Every
test PR is to be closed unmerged, with task/branch history retained. Any source
rollback is a reviewed revert, not a force push. Current main delivery remains
unverified until the host is reachable and authenticated deployment is tested.

## Executed negative tests and acceptance decisions

- Created exactly two additional owner-approved documentation-only test branches:
  codex/SCRUM-114-negative-status at43057c1590f57b04a26eefbaa4511d9b3802fd28
  from main5e459f2; codex/SCRUM-114-negative-target at
  fe64124d656a2ad624bd4c80e242052e9f6d6fbc from lahsen272eeb7. Git data API
  compare verified one added9-line Markdown file/one commit in each, no source
  changes relative to its respective base. Both created PRs were attached to chat.
- PR4 targeting main opened00:49:10Z with test114 already In Review; history
  stayed at2entries. Closed00:51:09Z, mergedAt null. No-change alone cannot prove
  the status condition skipped rather than an idempotent action/undelivered event.
- Manually reset only test114 In Review -> In Progress at00:51:11.533Z,
  changelog10337. Opened PR5 targeting lahsen at00:51:15Z. Status stayed In Progress
  and full history remained3entries through observation; closed00:52:26Z unmerged.
  Native audit condition-skip evidence remains pending; no false negative-test
  success claim. Neither test changed main/PR2 or actual developer branches.
- Re-read actual transitions first. Under user's explicit conditional acceptance,
  moved67/71/73 In Review -> Done via41; comments10052/10053/10054 record exact
  acceptance evidence, CI references and limitations.71's changed-code gate and
  73's approved bounded security pipeline are implemented/tested; live67 rights
  and review settings are active. Their completion does not merge their source.
- Kept70 In Review: deployed app health/JSON evidence still required. Kept74 In
  Review: healthy realm/discovery/roles/admin login is not real end-user OIDC JWT
  issuance.69 was already Done, not changed.113 remains To Do. Test114 is outside
  sprints and In Progress after explicit negative-test setup, not product work.

## VM access, implementation and tests

- User started/reconfirmed documented VM; retried same pinned-host-key SSH with
  existing Downloads key. Success: root sudo available, persistent ext4 mounted
  /srv/labsphere, Compose5.6.0, approximately14GiB available RAM and117GiB free
  managed-disk space; all4 existing dependency containers healthy. No credentials
  or secret contents printed, no dependency changes.
- Added fixed VM-side delivery.py, runtime manifest builder, pinned source-build
  Dockerfile, systemd service/timer and13 offline policy/archive/runtime/rollback
  tests. Added tests to existing Platform safety CI, not a privileged PR runner.
  JSON runtime has8 services, image IDs, loopback ports, non-root/read-only/caps-
  dropped limits and existing external dependency network. No app volume/secret
  mount. Source snapshots/hooks/CI identity/gate semantics are in delivery README.
- Added optional internal OIDC_JWK_SET_URI to the shared decoder, preserving
  public issuer/audience/time/signature validation.4 real signed-JWT fixtures
  passed on actual local HTTP JWK server. Subsequent CI coverage caught absent
  default-discovery coverage; added a5th actual discovery/signature test.
- An external actor committed/pushed all current work and earlier journals as
  85c098e171afe8dfc742f49bf2c55309061fc52c at01:04:02Z. This assistant did not make
  that commit or sweep prior files. Preserved it and inspected actual new CI:
  PR38833104700 all4 jobs pass, Jira linkage38833104686 pass; push38833101130
  fails differential coverage2/3=66.67%, uncovered decoder line56. This is correct
  fail-closed behavior, not a reason to lower the threshold or remove push checks.
  New default-discovery test fixes the missing proof; fresh publication/CI pending.
- First resumed Maven command used a mistaken JDK path and fell back to local
  Java25; no final Java21 claim from that invocation. Ran explicit actual cached
  Java21.0.12.1 JDK clean verify instead: all9 reactor projects pass in6m16s.
  After formatting the new5th test, targeted security-library+parent verify on
  Java21 passes in1m37s,13 library tests, with quality/module coverage gates.
  Complete Python build-config suite62passes, no skips; delivery suite13passes;
  actionlint passes (local ShellCheck/Pyflakes integrations explicitly disabled).
- Exported only committed85c098e to7,690,240-byte tar using git archive; SHA256
  0c416e4570a5e4d3706c09788521edc5c490cc9aac069076f6fd22324d9c80b9,
  matched after SCP to VM. Root-only candidate extraction at
  /srv/labsphere/candidate-85c098e. No working-tree secrets/ignored files exported.
  Initial VM source image build fails Maven checksum: JDK image lacks unzip, so
  wrapper switches to tar.gz but checksum pins ZIP. Kept checksum unchanged;
  install unzip only in build stage. Uploaded this reviewed Dockerfile overlay,
  explicitly labelled candidate overlay, not a pure85c098e provenance claim.
  Rebuild on VM passes full Maven Java21 reactor in2m32s, emits JSON ECS logs in
  tests, creates candidate api-gateway image. Running app health/image scans still
  pending; successful Docker build alone does not finish70 or delivery79.
- Added reviewed installer, private hidden-input credential helper and complete
  delivery runbook. Transferred only those non-secret controller/unit files to
  unique /tmp/labsphere-delivery-install.* directory. Root install returned
  CONTROLLER_INSTALLED_NOT_ENABLED; systemd-analyze verify and bash syntax pass.
  /opt controller/helper root0700; timer readback disabled/inactive. No credential
  file created, no GitHub token/API auth tested by controller, no automatic deploy.
- User pasted a credential in chat: immediately instructed revocation; never used,
  copied, tested, logged or persisted it. Separate redacted incident journal.
  Created only root0700 /etc/labsphere-delivery, then installed hidden-input helper.
  Replacement entry/revocation must occur privately by user; no token in commands.

## Still open at this checkpoint

Private replacement read-only credential and authenticated controller preflight;
fresh bugfix CI; all runtime image scans/health/rollback; first owner-accepted
main deployment and safe developer branch synchronization. Token readiness is
not inferred from receiving an exposed credential. No timer/main merge/branch
sync. Consult existing SCRUM-79 instead of duplicating its deployment requirement;
its OCI/develop wording must be aligned explicitly to approved Azure/main scope.
