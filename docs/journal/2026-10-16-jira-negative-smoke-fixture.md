# Disposable negative Jira automation fixture

Isolated test task: SCRUM-114. Do not merge either test PR.

Two owner-approved checks: a PR to main while the task is already In Review
must not perform a new transition; a PR to lahsen while the task is In Progress
must not move it to In Review. Each PR adds only this documentation file relative
to its own base branch. No application, infrastructure, workflow or permission
change is requested. Record native audit outcomes and issue history separately.
