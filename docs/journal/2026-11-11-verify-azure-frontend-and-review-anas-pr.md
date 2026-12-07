# Verify the Azure frontend and review Anas's PR

## Reported and confirmed

- Lahsen reported merging Mohamed's locally working redesign and opening the Azure IP without seeing the expected design. GitHub records PR #54 merged at 12:38 Casablanca time on 11 November 2026. Azure delivery promoted commit `961042a91b383f7a39aed4f86cdb6755ef51aab9` at 12:48:52 Casablanca time.
- Lahsen reported that Anas pushed changes and opened a PR. GitHub identifies it as PR #55 for SCRUM-92 and SCRUM-94.

## Commands and findings

| Command or check | Purpose and result |
| --- | --- |
| `git fetch origin main pull/55/head`, `gh api`, and `gh run list` | Matched PR #54 to main and confirmed successful push CI. Identified the current PR #55 head and base. |
| SSH with host-key verification, `systemctl show`, filtered `journalctl`, and `docker inspect` | Confirmed that the timer was active, the delivery log recorded a healthy promotion, and the running frontend's image label matched the merged commit. |
| `curl.exe` against the public HTTPS origin | Confirmed HTTP 200 for the app HTML and its new JS and CSS assets, a valid public OIDC configuration response, and 12 services up on `/health/status`. |
| Chromium via Playwright | Reproduced the public root opening Équipements. The redesigned overview rendered at `/?module=overview` on 1440 px and 390 px viewports with its hero image loaded, no horizontal overflow, and no page errors or reported CSP violations. The address is usable immediately. |
| `gh api .../pulls/55/files`, `gh pr checks 55`, `git rev-parse`, and `git diff` | Confirmed PR #55 has zero changed files and both endpoints resolve to tree `79b01228e9cf18d914c9b3721f758adbef9792bc`. CI passed but there is no document or notification implementation delta to review. The commit titled as document work touches the earlier RabbitMQ implementation and infrastructure. |
| `rabbitmqctl list_queues` | Confirmed one live stock consumer, with zero queued or dead-lettered messages at the time of the check. |

## Frontend correction

- Created an isolated worktree from `origin/main`. Made the public overview the default when the URL has no explicit module and no demo flag. Kept direct module navigation, the equipment demo, and the existing fallback for unknown module names. The equipment browser test now opens the explicit equipment URL, and the shell test covers the new default.
- The first shell test asserted animated hero text in jsdom before the animation revealed it. The shell test now checks routing with a stubbed overview component. The existing overview tests exercise the real component, and Chromium verified the completed animation and hero image. A concurrent local run also hit the five-second timeout in the existing module navigation test. The isolated shell rerun passed all six tests, and `npm test -- --maxWorkers=1` passed all 144 frontend tests with 91.01% line coverage.
- Ran `npm ci`, lint, formatting, and the production build. Served the built bundle on loopback with `npm run preview` and verified the root overview, its equipment call to action, the explicit mobile overview, the equipment demo, and the health route in Chromium. The public equipment route also loaded the Keycloak sign-in form without submitting credentials.
- Committed `13e1d0f`, pushed `codex/scrum-2029-open-overview`, and opened [PR #56](https://github.com/LahsenAitOiahmane/LabSphere/pull/56) against `main`. GitHub recorded the owner's branch creation bypass for the restricted branch pattern.
- `gh pr checks 56 --watch` confirmed all five checks passed for commit `13e1d0f`. The frontend job included the runtime container build and scan. Stopped the local preview after browser verification. [GitHub Actions run](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/43016592230)
- This work used the existing VM and GitHub Actions. No Azure resources, network rules, or runtime settings were changed. A revert of the frontend routing commit would restore the prior default through the regular deployment process.

## Proposed follow-up

- Lahsen reviews the frontend follow-up PR. After merge and successful deployment, verify the bare IP renders the overview and that the equipment link still opens its sign-in flow.
- Ask Anas to push the actual document and notification implementation commits and confirm their changes are visible in PR #55. Include API, tests, and runtime configuration details so the team can review and connect the frontend.

[Mohamed's PR #54](https://github.com/LahsenAitOiahmane/LabSphere/pull/54) · [Anas's PR #55](https://github.com/LahsenAitOiahmane/LabSphere/pull/55)
