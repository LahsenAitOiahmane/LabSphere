# Main branch protection enforced

Date: 2026-10-15, Africa/Casablanca. Related story: SCRUM-67 (not fully Done yet).

## Why and authorization

User asked to fully execute S0 stories in logical order. Repository main protection
is an explicit SCRUM-67 acceptance requirement and existing branch policy. This
action restricts existing access; no collaborator was added, paid plan purchased,
repository made public, or bypass granted.

## Commands and changes

Read-only gh api repository permissions/collaborators confirmed admin capability
and four existing write-capable logins: LahsenAitOiahmane, MAITO465, Sultan-zd,
4n4s2l2rn. GET branches/main/protection returned 404 Branch not protected.

Created .github/main-branch-protection.json as reproducible settings evidence.
Executed:

```powershell
gh api --method PUT repos/LahsenAitOiahmane/LabSphere/branches/main/protection --input .github/main-branch-protection.json
gh api repos/LahsenAitOiahmane/LabSphere/branches/main/protection
```

Applied strict required checks: Backend quality, Frontend quality, Platform safety,
Secret scan. One approving independent review, stale-review dismissal, CODEOWNER
review, last-push approval, resolved conversations, linear history, enforce admins,
no force-push, no branch deletion. No auto-merge/bypass configured.

Updated local CODEOWNERS with all four verified collaborators, so a single author
is not the only possible code owner. This file is not considered active on main
until merged there; the one-review requirement is already effective independently.

## Validation

PUT returned success. Independent GET confirmed all booleans and thresholds.
Required status checks were associated with GitHub Actions app ID15368. This proves
the rule settings exist; no destructive test push or unreviewed merge was tried.
The current failing security scan is still required and cannot be bypassed by the
owner via this workflow. Full story needs the code changes, actual PR acceptance
and independent review, so do not close SCRUM-67 solely on this settings change.

## Cost / rollback / next steps

No additional charge or license upgrade was requested. Settings restrict main;
developers keep pushing to their named personal branches. Any rollback weakening
main protection requires explicit user approval; never disable enforcement merely
to self-approve/merge. Finish CI fixes and request teammate review, then verify
protected main after the approved merge. Existing user changes preserved.
