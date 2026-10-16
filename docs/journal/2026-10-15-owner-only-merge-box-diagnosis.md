# Owner-only merge-box diagnosis from screenshot

Date: 2026-10-15, Africa/Casablanca. Scope: explain the supplied PR2 screenshot
and identify why GitHub reports BLOCKED despite passing checks. Read-only
diagnosis; no merge, bypass action or settings change executed.

## Evidence and commands

The user's screenshot shows PR2, main <- lahsen, headb4a94ac, all checks passed
(eight successful event jobs and one skipped CodeQL job). The blocking text is
"Cannot update this protected ref." The owner has selected the bypass checkbox;
GitHub offers "Bypass rules and merge (squash)". A screenshot of a selected
checkbox is not authorization for the assistant to click/merge.

- Read AGENTS.md, git status --short, current ownership/review JSON sources.
  Preserved the modified previous acceptance journal and untracked S0 journal.
- gh api repository ruleset25171676: active, includes main, sole bypass actor
  owner User108772283, current_user_can_bypass=always. Rules restrict creation,
  updates and deletion. No CI requirement is inside this ownership ruleset.
- gh api ruleset25171678: active history safety, only owner bypass, rules
  non_fast_forward/deletion. No CI/review bypass was added there either.
- gh api main/protection: four strict checks remain bound to Actions app15368;
  admin enforcement=true, PR-required object present, approvals0, mandatory
  CODEOWNER/last-push approvals=false, conversation resolution and linear history
  enabled, force-push/deletion disabled.
- gh pr view2: exact current headb4a94ac815e126ce6c2063b4137ec50d3172ef34,
  all eight required event-job results SUCCESS; CodeQL SKIPPED, not successful.
  reviewDecision empty, mergeStateStatus BLOCKED.
- GraphQL PR viewerCanMergeAsAdmin=false, consistent with separate enforced
  classic branch protection; it is not the same as ownership-ruleset bypass.
- gh api collaborators: owner is the sole administrator; MAITO465, Sultan-zd,
  4n4s2l2rn remain write collaborators and are not ownership bypass actors for main.
- Consulted current official GitHub creating-rulesets, available-rules and
  about-rulesets documentation. Restrict updates permits only listed bypass
  actors; rulesets and classic protections layer, all applicable rules apply.

## Diagnosis and user action

The screenshot resolves the earlier generic BLOCKED ambiguity: it names the
ref-update restriction and exposes the configured owner's exception. This is
expected for the selected owner-only restrict-update mechanism, not a missing
peer approval or failed CI. No speculative settings relaxation is necessary.

With the current verified configuration, selecting the owner exception allows
the owner to pass the ownership restriction; it does not remove the independent
classic PR/CI protections. Teammates cannot use the owner's allow-list entry or
merge main by voluntarily approving a review.

If the owner decides to accept the changes, they can use the displayed
"Bypass rules and merge (squash)" and confirmation themselves. This is their
acceptance action, including for an owner-authored PR; no teammate approval is
required. Recheck required checks against the exact current head before accepting.
Do not advise using a blanket admin/CI bypass, unprotecting main, or merging while
required checks fail. No actual merge was performed/tested by this diagnosis.

## Changes, cost, recovery and next steps

Only this new local Markdown journal created. No GitHub/Jira/Confluence mutation,
Git commit/push, additional CI run, cloud action, branch deletion or secret read.
No new resource cost; no rollback needed. Prior uncommitted journal work remains.

The owner alone decides when to accept PR2; the assistant has not accepted it.
After an actual accepted merge, verify the main commit and run results separately
and update Jira only against actual acceptance, not the existence of a merge button.
This evidence does not close S0 or mark CodeQL completed.

## References

- https://github.com/LahsenAitOiahmane/LabSphere/pull/2
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
