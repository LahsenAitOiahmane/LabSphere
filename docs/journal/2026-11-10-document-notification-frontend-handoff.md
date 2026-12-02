# Handoff for document, notification and frontend work

Date 2026-11-10 (Africa/Casablanca).

The owner reported that Mohamed cloned his synchronized branch and started frontend
work. The owner also reported assigning the two remaining backend services to Sultan.
Those work assignments are user-reported. No teammate was contacted and no Jira
assignee was changed.

`git fetch origin main`, `git ls-remote --heads origin`, and `git ls-tree` verified
main and the remote Mohamed branch at `cd5ff95`, and identified document and
notification as application skeletons. Equipment, maintenance, calibration and stock
have accepted OpenAPI contracts. Reviewed the deployment and backend architecture
notes. `gh pr view 51` and `gh pr checks 51` confirmed the RabbitMQ PR is open,
ready for review, and green on its current revision.

Proposed work is separate PRs from Sultan for document (SCRUM-92) and notification
(SCRUM-94), with early contracts, migrations, isolated credentials, private network
wiring, gateway rules, tests and an explicit rollout and rollback plan. Document
uploads need a route and size design that accounts for the gateway's JSON body limit.
Notification can start with an in-app low-stock alert. It needs a verified publisher
for the stock outbox event in addition to its consumer. Test with disposable broker
and database data and avoid real mail recipients during the initial slice.

Mohamed can continue his current work on `mohamed` against the accepted OpenAPI
contracts and existing authenticated gateway. Keep pending APIs as explicit mocks
until Sultan shares the contract. The owner can review and merge PR51 through the
normal process, then verify one controlled RabbitMQ delivery on Azure. Review each
teammate PR's contract, tests and runtime wiring before merging. Keep the work
parallel and coordinate any contract changes first.

No application, branch, Azure or Jira state was changed. No cost impact or cleanup.
