# Sprint 0 ordering and completion audit

Date: 2026-10-15 (Africa/Casablanca). Status: ordering correction applied and
membership verified; S0 is NOT complete.

User requested correcting S0 before S1 and checking whether every S0 task is done.
Inspect actual board/sprint metadata and membership, not issue summaries alone.
Use the connected Jira site/project SCRUM discovered in the status reconciliation.
Read-only operations: listJiraBoards, listJiraBoardSprints, getJiraBoardSprintData;
then inspect issue acceptance criteria against repository and operator evidence.

Any sprint update must preserve its existing name/goal/start/end fields because
manageJiraSprint update clears omitted values. No sprint will be started, closed,
deleted or marked complete just to repair display order. Do not rewrite history,
move issues between sprints or invent a sprint deadline without evidence/authority.

## Cause and original state

Board 1, SCRUM board, project LabSphere/SCRUM. Complete sprint listing has nine
entries: empty closed legacy SCRUM Sprint 0 (ID 2), active S1 (16), future S0 (15)
and future S2-S7. The legacy sprint was completed on 2026-10-14 and has no issues.
It is not evidence that the intended foundation sprint was completed.

Original S0 (15) contained SCRUM-67,68,69,70,71,72, all To Do. Original S1 (16)
contained SCRUM-73,74,75,76,77,78: two In Progress and four To Do. Both had
overlapping 14-28 October dates. Dates on later future sprints also overlap;
no full schedule replan is authorized by this correction.

## Explicit approval and changes

Asked whether to swap names AND memberships, preserving assignees and dates,
without closing a sprint. User explicitly answered Yes, swap names and tasks.

Used manageJiraSprint update with ID, new name, original empty goal, startDate
and endDate in each call:

- ID16: S1 - Identite et equipements -> S0 - Cadrage et fondations; stays active.
  Original times preserved: 2026-10-14T15:37:09.000Z to 2026-10-28T15:37:09.000Z.
- ID15: S0 - Cadrage et fondations -> S1 - Identite et equipements; stays future.
  Original times preserved: 2026-10-14T15:37:09.132Z to 2026-10-28T15:37:09.132Z.
- manageJiraSprint addIssues moved original six S0 issues to ID16 and original
  six S1 issues to ID15. No additional issues, estimates or assignees changed.
- Read back both sprints through getJiraBoardSprintData: names/states/membership
  correct, six issues each. No start/close/delete call issued; closed ID2 untouched.

Connector output includes completeDate values even on active/future sprints.
Treat lifecycle state as authoritative; do not infer completion from that field.

## Acceptance audit (not merely status labels)

| S0 issue | Reconciled state | Evidence / remaining work |
|---|---|---|
| SCRUM-67 repository/review conventions | In Progress | Branches and local conventions exist; main protection and independent required reviews not enforced |
| SCRUM-68 Jira-GitHub automation | To Do | Manual connected-tool updates are NOT PR-triggered automation; actual prefix SCRUM, old CAC/develop text obsolete |
| SCRUM-69 dependency Compose | In Review | Four dependencies healthy on dev VM; Azure Blob replaces MinIO; local portability/acceptance review remains |
| SCRUM-70 Spring service skeleton | In Progress | Sources/Actuator/security tests and structured JSON logs under local validation; no reviewed deployment acceptance |
| SCRUM-71 backend CI | In Progress | Workflow/gates prepared and local checks under validation; GitHub successful run on final commit still required |
| SCRUM-72 infrastructure IaC | In Progress | Azure provisioned manually; OCI target obsolete and no Terraform Azure apply demonstrated |

Outcome: zero of the six full S0 acceptance scopes can be declared Done. Separate
verified operator tasks are recorded Done without being inserted into S0 just to
inflate its completion percentage. Review is not merge approval or sprint closure.

## Validation, rollback and next steps

No cloud charges, secrets or backup files uploaded. Renames/memberships can be
reversed using the exact original mapping above if requested. Do not close either
sprint for rollback. Next: close real S0 gaps, then revise the overlapping dates
with the team and advance to S1 when the foundation acceptance is satisfied.
See the Jira reconciliation journal for complete issue-level write results.
