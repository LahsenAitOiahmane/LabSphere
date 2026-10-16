## Jira

SCRUM-<number>

Put the real key(s) in the **PR title**, not only this body, for example
`feat(equipment): SCRUM-77 add equipment`. Keep your assigned personal branch.
The Jira linkage check validates title syntax offline; it does not confirm issue
existence, enable the Jira connection, or mark a story Done.

## Change and reason

Describe the behavior, scope and acceptance criteria.

## Validation

- [ ] Tests added/updated and local verification passed
- [ ] CI passed on the exact commit
- [ ] Security, RBAC/pole scope and error handling reviewed
- [ ] Database/API/event compatibility checked where relevant
- [ ] UI loading/empty/error/accessibility states checked where relevant
- [ ] Task journal created under docs/journal

## Risk and rollback

List affected data, configuration, deployment steps and rollback limitations.

## Review

Request Lahsen's review and wait for Lahsen to accept/merge. Only
@LahsenAitOiahmane can merge main; all four required CI checks must pass.
For Lahsen-authored PRs, no teammate approval is required: the owner's explicit
merge is acceptance. GitHub does not support author self-approval.
Never push directly to main. Update your own branch from main before submission.
