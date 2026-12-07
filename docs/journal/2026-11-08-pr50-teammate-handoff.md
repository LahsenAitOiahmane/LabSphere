# PR #50 teammate handoff

Date 2026-11-08 (Africa/Casablanca, client date).

The owner asked what to do after the review and what to tell the teammate. Ran
`gh pr view 50` to confirm the PR remains open at reviewed head `81312ebd`.
Used `rg --files docs/journal -g '*pr50*'` to locate the original review and
preserve its reproduction evidence. No code, Jira status, PR or Azure changes.
No cost impact or cleanup required.

Keep the PR open. Ask Anas to remove the public maintenance event ingestion route
while keeping manual stock consumption, and make maintenance V2 compatible with
the previous backend image. Ask for regression tests showing ordinary callers
cannot inject events and the previous image can still resolve an intervention
after V2. Have Anas push both fixes to the existing PR and rerun CI. Review that
revision before the owner merges. Track RabbitMQ publication and consumption
separately. See [the detailed review](2026-11-08-review-pr50-stock-and-maintenance.md).
