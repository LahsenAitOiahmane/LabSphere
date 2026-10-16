# Scoped Dependabot branch permission exception

Date: 2026-10-15, Africa/Casablanca. User explicitly approved allowing only the
verified Dependabot app to manage dependabot/** branches while keeping teammate
ownership and owner-only main integration intact.

## Why and commands

The newly strict owner-only catchall would otherwise prevent existing configured
dependency updates from opening their branches. Explained this impact and asked
for approval before granting an app exception. The user answered Yes.

Earlier `gh api apps/dependabot` returned app ID29110, slug dependabot, owner
github. Used that verified Integration ID, not the bot's user ID, a guessed app
or a broad write-role exception. No app installation or paid plan was requested.

Used apply_patch for .github/rulesets/branch-dependabot.json and exact exclusions
in owner-other-branches.json and branch-history-safety.json. Applied in fail-safe
sequence through GitHub CLI API version2026-03-10:

1. POST repository rulesets with the bot JSON. Returned new active25172031.
2. PUT ruleset25171676 with owner catchall JSON, excluding only the bot namespace
   in addition to existing three teammate branches.
3. PUT ruleset25171678 with safety JSON, excluding only the bot namespace.

Commands used gh api --method POST/PUT with --input <exact JSON path>. Each prior
step must succeed before the next, so an overlap fails closed rather than grant
unrestricted access. No old ruleset was deleted or recreated.

## Final configuration

Bot rule target branch; active; exact recursive pattern
refs/heads/dependabot/**/*; creation/update/deletion restricted. Bypass actors
are only owner User108772283 and verified Integration29110, always mode.
Excluding that namespace from history safety allows the app's normal rebasing
and cleanup behavior there; the dedicated ownership rule still blocks teammates.

No bot bypass applies to main, lahsen, anas, mohamed, sultan or release tags.
No human gained any extra branch rights. Main's classic review/check/admin
protections are unchanged; only the owner can merge any bot PR to main.

## Validation and results

GET effective rules/branches for dependabot/example,
dependabot/npm_and_yarn/frontend/vite-1 and
dependabot/github_actions/actions/checkout-1: exactly one update rule, ID25172031.
All returned BOT_NAMESPACE_VERIFIED. This confirms the recursive pattern covers
both shallow/nested names without creating those branches.

Read bot rule: active, exactly two actors, correct Integration29110. GET main
effective rules: bot rule absent; owner-only catchall still applies with owner
as its sole bypass. Full branch-policy validation from the parent task is retained.
This is configuration evidence, not a claim that a scheduled Dependabot PR was
created or that an end-user cross-branch rejection test ran.

No source branch, release tag, application image or cloud resource was created,
deleted or deployed. No secret was read or logged. Updated README, policy and
progress report to reflect the approved exception, not a pending choice.

## Publication, cost, recovery and next steps

The parent report/policy was committed6383c06 and normally pushed to lahsen.
GitHub printed an ownership-rule bypass audit notice for the owner's allowed
push to lahsen; this was not a main update or CI/review bypass. This source/docs
follow-up also uses explicit path staging and a normal commit/push, never force.

No Azure or paid-plan change. Normal bot activity/CI can consume existing runner
and artifact allowances. Confluence publication is separately blocked by the
recorded site404; no page publication is claimed by this exception.

If revocation is authorized: first remove the bot namespace exclusions from
owner catchall/safety, confirm restrictions, then disable only25172031. This
fails closed and preserves human ownership/main protection. Do not remove the
catchall first or broadly exempt all apps.

Next: read current-head CI, keep PR2 for independent review and owner merge,
and verify the next real dependency-update run separately. No forced update
job or live branch mutation was used just to test these permissions.
