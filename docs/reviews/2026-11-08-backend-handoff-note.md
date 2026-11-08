# Message for the backend developer

> Thanks for the maintenance and calibration work. Both modules built and passed CI. The Azure
> rollout exposed a missing integration step. The runtime still used local database and equipment
> addresses, and the gateway had no routes for the new APIs. The platform follow-up covers those
> connections.
>
> For the next backend PR, include the service's database schema and role, secret **names**,
> internal service URLs, gateway routes, readiness check, and the commands or results showing that
> migrations and an authenticated request work through the gateway. Test a wrong-role or
> wrong-pole request too. If a platform change belongs to someone else, link that PR and call
> it a merge prerequisite in the description. List every affected Jira story, including any
> second service, and keep the README and OpenAPI contract in sync.
>
> For this release, please follow up on independent intervention approval, end-to-end PDF
> certificate attachment, alert delivery, and the critical breakdown input to equipment status.
> Keep those items in review until their acceptance tests pass.
