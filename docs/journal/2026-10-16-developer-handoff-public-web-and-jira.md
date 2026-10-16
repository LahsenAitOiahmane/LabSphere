# Developer handoff, public web access and Jira reconciliation

Date: 2026-10-16, Africa/Casablanca. Task in progress.

## Authorized outcome and plan

Owner requests: synchronize developer branches with accepted main; make the
development interface visible at the VM public IP; retain owner-only main PR
acceptance and automatic CI-gated VM builds/deployments; audit Jira technology
wording and journal actual completed tasks without duplicates.

1. Inspect current repository, branch trees/history, runtime listeners and Jira.
2. Preserve every branch commit; fast-forward compatible developer branches and
   resolve only demonstrated obsolete foundation differences on diverged branches.
3. Add a versioned, tested host web edge on80, forwarding UI and authenticated API
   to existing loopback endpoints. Keep admin/data/raw service ports private.
4. Install the reviewed web configuration without replacing running app/data,
   request the narrow Azure HTTP rule if no management session is available,
   verify local/public positive and negative routes. No public login before TLS.
5. Correct Jira titles/descriptions with original wording/history retained; add
   missing bounded tasks/evidence, do not mark future features Done. Refresh
   existing report; validate CI and hand off any source PR for owner acceptance.
6. Journal commands, observed results, costs, recovery and remaining actions.

## Initial evidence / commands (actual)

Read AGENTS.md; git status showed existing modified readiness report and five
untracked earlier journals, preserved. Read azure-compute skill and complete
VM-troubleshooter workflow, cannot-connect router and network-connectivity
reference. Read status-report skill; inspected azure-rbac but no RBAC change is
needed/authorized. Queried all Jira issues with summary/description/status/parent/
assignee (one page, isLast=true). In-memory results retained for focused audit.

`git fetch origin`, branch logs/tree diffs and `git merge-tree --write-tree
origin/main origin/anas` are read-only diagnostics apart from fetched Git objects.
The merge-tree test exposes four add/add conflicts in report/delivery files;
no working tree merge started. An accidentally oversized triple-dot diff was
truncated; narrowed to two-tree comparisons, no data modification from that read.

SSH pinned host/key, read-only `ss -lntp`, `ufw status`, `command -v nginx/az`,
Docker names/port bindings: only22 public; frontend127.0.0.1:8088, backends127.0.0.1,
no80 listener; UFW inactive; nginx and Azure CLI absent. No Azure CLI available
locally and no Azure management connector. No credential scope broadened.

Official Microsoft NSG guidance consulted:
https://learn.microsoft.com/en-us/azure/virtual-network/tutorial-filter-network-traffic
An NSG must permit the web port separately from an actual listening web server.
Existing effective NSG rules not yet independently inspected. Requested owner add
only TCP80 Internet inbound with unused priority300/nameAllow-LabSphere-HTTP,
preserving SSH and keeping raw service/admin/data ports closed. This is proposed,
not execution proof; no80 reachability success claimed yet.

## Pending work and constraints

Use HTTP only for non-sensitive dev preview, not OIDC/password/session transport.
HTTPS/domain and actual developer business routes remain separate acceptance.
No unreviewed source change to main; owner retains merge acceptance. Main-push
deployment already works; this task adds ingress, not a privileged Actions runner.
Do not create paid services, AKS, ELK, broad roles or new infrastructure implicitly.

## Costs / recovery / next steps

No new Azure SKU planned. Host Nginx uses existing CPU/disk; public egress and
ordinary CI/API calls may use allowances; no monetary spend measured. Keep
rollback copies of any existing site configuration and test before reload.
No destructive branch operations or volume resets. Execution/validation will be
appended before task completion; unresolved steps must remain explicit.

## Executed branch synchronization

`git diff --quiet origin/anas c653c81fb6e38bfd1a3bb56c4b2b57daa1ef1d3a`
returned0: Anas's unique1ce072d commit is a byte-identical old-main foundation,
not independent feature work. `git diff origin/main origin/anas` found only eight
obsolete delivery/report/journal differences. Root lahsen tree also equalled main
before pending local edits. Captured accepted main
eeaf5c61f0daa2189e4340511e6186bddfe44271, treee445891c7eccd268bfc4ad00b1c73cb0b71cace4.

Created a normal two-parent merge commit using `git commit-tree` with that exact
accepted tree, parents1ce072d392feaf5db66d1bc1b552f8124a424ddb andeeaf5c6, result
746ff358ab3d5dec39dd5c070317eb1141749a6a. This explicitly resolves the four
obsolete add/add foundation conflicts to accepted main while retaining both
parents. `git push --atomic origin <main>:refs/heads/sultan
<main>:refs/heads/mohamed <merge>:refs/heads/anas` succeeded NON-forced.
Expected owner-authorized rule bypass messages appeared for personal branch
write restrictions only; no rule was edited and main was not pushed. After fetch,
all three tree diffs exit0 and main-is-ancestor-of-anas exit0. Sultan/Mohamed
fast-forward from03c3fa7; no developer commit removed. Laptop local changes are
outside these remote-branch checks and must be merged normally by each developer.

## Executed public edge implementation

Added infra/edge/labsphere-http.conf, reviewed install.sh, seven offline policy
tests, read-only public-check script and README/developer contract; CI runs the
policy tests and real config parsing in a pinned unprivileged Nginx container.
The host edge forwards / ->127.0.0.1:8088, /api/ ->127.0.0.1:8080 preserving path,
sets bounded timeouts/body size/API request rate, sanitizes forwarded client IP,
and returns404 for admin/realms/actuator/metrics/Swagger diagnostics. Data/admin/
individual app bindings and delivery controller unchanged. No public OIDC enabled.

Over existing pinned SSH: `sudo -n apt-get update -qq` and signed Ubuntu
`apt-get install -y --no-install-recommends nginx`, installed nginx/nginx-common
1.24.0-2ubuntu7.18 (570kB downloaded, about1602kB installed; four other packages
not upgraded, not a full patch assessment). `mktemp -d /tmp/labsphere-edge.XXXXXXXX`
returned /tmp/labsphere-edge.FFXCUreS, scp transferred only nonsecret edge files.
`bash -n`, Linux seven tests, reviewed sudo installer, `nginx -t` passed; Nginx
enabled/active. Backup /etc/nginx/labsphere-before.FKoL8x5X retained. Only the
stock default site's symlink was removed, underlying config retained, recoverable
by recreating it. No app/dependency restart, volume deletion or data change.

Owner supplied screenshots during install: default Nginx page transiently visible
after package installation, and actual NIC NSG nsg-labsphere-dev attached to
vm-labsphere-dev-01339, no subnet association shown for that NSG. Existing inbound
1000 default-allow-ssh22/TCP Any,1010 default-web80/Any,1020 allow-https443/Any;
normal VNet/LB/defaultdeny rules. This supersedes proposed new80 rule: no duplicate
rule was needed or created. Effective subnet NSG rules not independently fetched.
User's docker ps independently agrees healthy apps/private port bindings. Root
Docker access is operator-only; no suggestion to alter those bindings.

External `curl.exe --max-time15 -D - http://172.208.106.244/` returned200 and
X-LabSphere-Environment:dev, actual LabSphere HTML not Welcome-to-nginx. Public
Python GET smoke check: both JS/CSS assets200, /200, no-token API401, admin/realms/
actuator/Swagger/api-docs404. Browser tab opened via computer-use browser APIs;
AX/screenshot rendered LabSphere styled French module shell, explicit API not
configured/no lab data message. This proves UI render, not domain functionality.
Public HTTP is non-sensitive preview only; TLS99/SPA OIDC80 remain pending.

## Tests, failures and corrections

Seven edge policy tests pass Windows/Linux. Initial test split mixed uppercase
with lowercased text; corrected assertion, no gate weakened. Windows Docker
Desktop Linux pipe absent at this time, so no local Docker syntax pass claimed.
Ran pinned Nginx syntax command on VM instead. Initial cap-dropALL root parser
failed cache-directory chown; changed ONLY disposable CI parser to user101:101
and small mode1777 cache/run tmpfs, still no network/caps, readonly config/root,
no Docker socket mount. Real Nginx parse now succeeds; expected ignored root-user
directive warning in unprivileged parser, not actual host Nginx config failure.

Existing19 delivery tests pass;23 portable bootstrap tests pass with4 Windows
platform-specific skips;62 build-policy tests pass. No new Java/frontend source
change, no fabricated full local Maven/npm execution. Hosted CI to be verified
on final source head. Two failed apply_patch contexts changed no files; narrowed
context after reading journal tail. One quoted inline Python smoke attempt exited1
without output; replaced with versioned check_public.py, successful external GETs.

## Jira reconciliation (actual)

All original descriptions retained under explicit history headings. Updated15
active issue descriptions and eight of their titles (58,68,75,76,92,95,99,103):
Azure replaces OCI; Blob replaces MinIO; SCRUM not CAC issue keys; TSX/CSS not
installed Tailwind/.jsx; Boot security skeleton not installed Spring Cloud Gateway;
Recharts/GSAP/ELK are future options, Nginx not installed Traefik; actual-main
acceptance supersedes stale PR20 pending; off-VM restore and TLS still incomplete.
Corrected missing IaC reference109->113, not nonexistent72. No assignee/sprint/
existing status changed by these text edits. Readback74/79 nowDone occurred
externally, retained; no new claim of actual SPA OIDC login evidence.

Marked old duplicate epics6–14 titles [Historique — voir58–66] and added pointers,
preserving original titles/content in field history/descriptions, not deleting or
falsely completing them. SCRUM-4 generic Subtask2.1 comment10063 requests scope
clarification; no guessed title/Done. Created bounded tasks115 publicedge (In
Progress),116 branchsync (Done after equality/ancestry proof),117 wiki publication
(Done after earlier actual readback),118 budget (To Do, prior journal explicitly
says no budget created),119 SSH hardening (To Do, trusted IPs/Azure access needed).
New task creation used existing project Task type/epic parents, no sprint moves.
Discovered transition IDs separately before116/117/115 moves. Public edge
execution proof/comment10064 added to115; source acceptance still pending.

Generated docs/reports/2026-10-16-jira-evidence-index.md mapping every54 current
journal to existing/new work packages. It includes guidance/failures/checks without
claiming that all entries are completed features. Existing readiness report now
has an up-to-date checkpoint and labels earlier observations historical.

## Remaining at source-review checkpoint

Await real CI on the new owner-review PR, then owner acceptance into main. No
assistant auto-merge is authorized by the owner's standing acceptance-only policy.
Latest accepted-main auto-build/deploy was already independently proven in the
post-PR20 check. Edge routing automatically follows the same stable app ports.
Need refresh Confluence, link evidence index into Jira, verify final branch/runtime
and repository status, and append resulting checks/PR before handoff.

## Recovery fixture, final source and external records

Real safe rollback test used a deliberately invalid nonsecret config under exact
staging child /tmp/labsphere-edge.FFXCUreS/invalid. Installer's nginx -t rejected
the unknown directive before any reload; nonzero exit observed, before/after
installed-site SHA256 identical, nginx active, fresh config parse passes and UI
still200/LabSphere. Temporary local invalid-fixture file removed via apply_patch;
remote nonsecret fixture and private operator backups retained for audit, not
automatically reused. No running app or data was removed.

Actual external TCP probes:80 reachable;443 NOT reachable despite its NSG allow;
8080–8088,15672,5432,6379,5672 all NOT reachable. The earlier Docker port listings
and HTTP/admin checks agree with these results. No TLS success claimed. Owner
can refresh explicit HTTP URL; browser security warning is not bypassed.

Git commit a3d237c contains the14 scoped source/docs files and earlier pending
journals. Normal `git merge --no-edit origin/main` encountered two documentation
conflicts caused by the earlier squash merge; inspected `git diff --cc`, retained
the locally updated historical descriptions using apply_patch, resolved only that
file, then merge commit b13e43978f25e5f933fa7febd3acf6fd5c24c2fc. main ancestor
check passed. Normal `git push origin lahsen` succeeded; no force or main write.
Root owner branch is intentionally ahead with the new implementation; developers
retain only accepted-main content until owner accepts it.

Created owner-review PR22:
https://github.com/LahsenAitOiahmane/LabSphere/pull/22
Attached it to this chat. No main merge or auto-merge enabled. PR title links115/
116, metadata gate passed and native automation moved115 to In Review.116/117
remain Done,118/119 To Do. Explicit parent fields and parent-specific JQL verified
115/116/118/119 under58 and117 under66; compact response had hidden the parent,
evidence read returned it. No sprint move/duplicate new task/recreated story.

Twenty-one Jira comments10065–10085 link grouped journals from all54 entries;
global index linked as well. Additional scope clarifications and actual runtime
comment10064 retained. Counts may overlap where journals span multiple packages;
no duplicate feature delivery claimed. Raw source token never read or copied.

Confluence page425986 updated with complete fresh HTML read/snapshot token,
new top checkpoint and preserved all earlier body/IDs; no media/comment removed.
Version2 saved16/10/2026T21:21:33.739Z (22:21:33 Casablanca), full readback verifies
public URL, PR22, new/current status and retained historical headings. Public
link remains DISABLED, existing space access unchanged. No new page/space/plan.
Readiness report includes equivalent checkpoint; wiki is a dated snapshot.

Live GitHub main protection readback: admins enforced, force push false,
peer approvals0, four required Backend quality/Frontend quality/Platform safety/
Secret scan contexts unchanged. Owner still accepts main; no weakened gate.

PR22 initial head CI: push38968617436 and PR38968679733; metadata38968679764
passed, CodeQL38968679687 skipped. Final required-check conclusions are verified
again after the last source/journal commit and recorded with exact head in Jira115.
No promise of main deployment for an unmerged source PR. Actual live application
remains accepted eeaf5c6; new edge is reviewed operator configuration.

## Completion boundary and handoff

Implemented now: preserved/synchronized three developer branch trees, public
non-sensitive preview, versioned/tested edge + CI parser, corrected Jira scope,
new bounded missing task records,54-journal index, updated Confluence and owner PR.
Source PR acceptance remains owner action. Repeat main CI/deploy/equality checks
after any future owner merge before distributing that newly accepted snapshot.
No owner laptop work discarded or automatically pulled on developers' computers.

Outstanding tracked infrastructure/feature tasks are not concealed: HTTPS99,
SPA OIDC80/gateway business routes76, Terraform113, unverified budget118, safe SSH
restriction119, off-VM full recovery103, ELK/SIEM97/98 and developer feature stories.
No DNS choice/private credential/management permission invented. Current HTTP is
not suitable for real user logins or documents. VM shutdown23:00 remains unchanged.

For rollback of this task: close unmerged PR without merging; preserve current
main/branch histories, no resets. Restore only dedicated Nginx config from the
printed backup/recreate stock symlink if desired, test before reload; if stopping
Nginx, confirm no other sites depend on it. No NSG rule added to remove. Jira
field history/original description and Confluence version history allow reviewed
reversal of documentation, not deletion of audit evidence. No new SKU/paid plan;
ordinary CPU/disk/public-egress/CI/Atlassian allowances apply, costs unmeasured.
