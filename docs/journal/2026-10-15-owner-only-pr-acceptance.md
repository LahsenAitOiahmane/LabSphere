# Owner-only pull-request acceptance

Date: 2026-10-15, Africa/Casablanca. User explicitly clarified that only Lahsen
accepts/merges any PR, including his own; no teammate approval should be required.
This supersedes the earlier independent-peer-approval proposal.

## Scope, decisions and safety

GitHub prohibits author self-approval. Implement the requested workflow as zero
mandatory separate approvals plus the existing owner-only main update restriction.
The owner's explicit merge is acceptance. Teammates remain unable to push or
merge main; owner-authored PRs do not depend on someone else. No PR is accepted
or merged by this settings change. Keep required CI and PR-only main integration.

Read AGENTS.md and official current GitHub branch-protection/review docs before
changing access controls. No skill directly matched this permission configuration.
The user explicitly authorized removing the peer gate, not bypassing security
checks, deploying, merging PR2, or rewriting/synchronizing others' branches.

## Commands and operations

- git status --short / branch / scoped source reads: working on lahsen. Preserve
  the pre-existing untracked s0-current-status-check journal from the prior task.
- gh api repository main/protection and rulesets: read current settings; initially
  one required approval, mandatory CODEOWNER and last-push approval. Existing
  owner-only25171676 and teammate/bot namespace restrictions remain active.
- gh pr view2 and reviewThreads GraphQL: review requests for three teammates,
  no changes-requested reviews or unresolved review threads; an existing Copilot
  quota comment is not an approval/blocking rejection and was left untouched.
- apply_patch created a minimal review payload. Initial source was
  .github/rulesets/main-pr-review-settings.json, subsequently relocated to
  .github/branch-protection/main-review-settings.json to avoid treating it as a
  rulesets-POST payload.
- gh api --method PATCH
  repos/LahsenAitOiahmane/LabSphere/branches/main/protection/required_pull_request_reviews
  --input <review-settings JSON>: succeeded; echoed approvals0,
  code-owner-review=false, last-push-approval=false, stale-review-dismissal=true.
- Full protection GET: PR-required object still present, strict four checks with
  expected Actions app15368, admin enforcement, conversation resolution, linear
  history and no-force/no-deletion all preserved. No bypass actor or app added.
- Used official review-request DELETE endpoint with an apply_patch-created,
  ignored .tools JSON listing only MAITO465, Sultan-zd and4n4s2l2rn. Removed these
  pending requests from PR2; subsequent read returned an empty request list.
  No submitted review, code comment, file or branch deleted. Requests can be
  reissued if the owner later wants optional peer input.
- Read current PR body, replaced only its outdated independent-review paragraph
  using gh pr edit2 --body with the otherwise preserved body. No merge command.
- GitHub effective rules/main and GET25171676: active owner-only User108772283,
  no teammate/bot main update permission. Compare main...lahsen: behind_by0.
- gh pr checks2 --required: all four contexts passed for pre-change headb138b1f;
  check app IDs match required15368. CodeQL skipped, not counted as passed.
- GraphQL schema/readback confirms requiresApprovingReviews=true with count0
  (the PR requirement remains), requiresCodeOwnerReviews=false. ReviewDecision
  is null, not REVIEW_REQUIRED. PR remains open and has generic mergeStateStatus
  BLOCKED; no claim that a real merge was tested or every mergeability condition
  cleared. Potential merge commit had no status rollup at this initial check;
  the exact cause of the generic flag is not established by that observation.
- getJiraIssue SCRUM-67 full: read its existing plain Markdown acceptance before
  editing. editJiraIssue description only: align obsolete CAC/develop/one-peer
  criterion to explicitly requested SCRUM/main/owner-only acceptance. Preserved
  existing title, assignee, status In Review, sprint and all other fields.
- Added Jira evidence comment10036 distinguishing approval removal from other
  mergeability conditions and recording that no PR merge occurred.

## Source/documentation changes

CODEOWNERS now names only @LahsenAitOiahmane. It routes reviews once integrated
into the base branch; mandatory CODEOWNER review is off so it cannot deadlock
his own PR. Source CODEOWNERS is not the access-control mechanism.

Updated PR template, README, current branch-access policy and delivery strategy.
Added a clearly dated correction to the historical progress report rather than
silently rewriting old evidence. Policy includes safe own-branch synchronization:
git fetch origin; git switch <own-branch>; git merge origin/main; resolve conflicts
there; git push origin <own-branch>. First commit/stash unrelated local work.
No reset, force-push, automatic merge bot or branch-sync job was introduced.

Other teammates can still comment or voluntarily review because they retain
GitHub collaborator roles. They cannot accept a PR into main. GitHub may mark
changes-requested reviews/unresolved conversations as blockers; the owner can
handle/dismiss feedback. No such rejection existed at the initial check. No
separate teammate approval, self-approval API workaround or global admin bypass
is required by the new review settings.

## Validation, cost, publication and rollback

Validate source JSON, scoped/staged whitespace and exact changed paths before a
normal commit/push on lahsen. Do not include the unrelated untracked prior journal.
The new source/docs head triggers CI; old green results must not be attributed
to it before its own runs complete. No code, runtime or CI workflow changed.
One orchestration call had a JavaScript syntax error before execution; corrected
it and submitted the Jira comment once, with no duplicate write or partial patch.

No paid plan, Azure resource, VM action, secrets, ownership transfer, visibility
change, release tag or branch deletion. API changes are immediate; committing
the source payload alone does not apply them. Source docs/CI consume only usual
repository allowance. No exact bill was queried.

If the owner later requests rollback, PATCH required approvals1, mandatory
CODEOWNER=true and last-push=true, restoring earlier CODEOWNERS through a normal
PR if desired. Do not disable existing owner-only update rules or CI to roll back
the approval policy. Review requests are recoverable by requesting them again.

Next: read exact-head CI and settings, leave PR2 open for Lahsen's own explicit
acceptance. Do not mark SCRUM-67 or S0 Done merely because review policy changed.
No website configuration is necessary; later owner acceptance uses a protected
squash merge after the checks, not a settings change or CI bypass.

## Final verification follow-up

Committed/pushed the eight scoped source/docs files as
b4a94ac815e126ce6c2063b4137ec50d3172ef34. Explicit path staging excluded the prior
untracked S0 status journal. Source JSON parsing, git diff --check and staged
whitespace validation passed; only existing CRLF normalization warnings appeared.
The owner push to lahsen logged the expected narrow ownership-rule bypass, not a
main/CI bypass. No source or runtime test configuration changed.

Both exact-head runs completed successfully, all four required jobs:

- PR: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38772408142
- Push: https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38772405060

CodeQL remains skipped. Review count remains0; reviewDecision empty and no peer
review requests remain. Owner-only25171676 remains active and reports
current_user_can_bypass=always for its narrow ownership rule. Main still5e459f2.

Despite those results, generic mergeStateStatus remains BLOCKED. No causal claim
or actual merge test was made. Asked the owner for the exact merge-box message
or screenshot, explicitly not to merge/bypass checks yet. Jira received the final
CI/settings evidence and unresolved generic-block caveat. SCRUM-67 stays In Review.
This follow-up is saved locally after the verified source commit; it is not a
new pushed commit with separately verified CI. No further GitHub setting was
changed speculatively to clear an unexplained flag.

## Reference links

- https://docs.github.com/en/rest/branches/branch-protection#update-pull-request-review-protection
- https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews
- https://docs.github.com/en/rest/pulls/review-requests#remove-requested-reviewers-from-a-pull-request
