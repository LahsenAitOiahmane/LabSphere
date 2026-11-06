# Patch frontend musl runtime vulnerability found during branch synchronization

Date: 2026-11-06, Africa/Casablanca.

## Actual discovery

After explicitly authorized branch synchronization, all developer branches have
the exact accepted main905e6167 tree. Their automatic CI detected a current High
container vulnerability even though that baseline passed on November5. Source
branch equality is not a claim that today's security scan is green.

`gh run view42290909044 --log-failed` identifies the failing step as the complete
frontend image Trivy scan, not React tests. Downloaded only its public package
security artifact with `gh run download ... --name frontend-image-security
--dir .tools/frontend-security-20261106` and parsed selected vulnerability/package
fields; no credentials or operational VM state in that artifact.

Finding: CVE-2026-107891, HIGH, musl-utils1.2.6-r2, fixed1.2.6-r3, regcomp integer
overflow/arbitrary code execution advisory. The same image already contained
musl1.2.6-r3, but musl-utils stayed onr2. Alpine's official tracker independently
lists3.24-main fixed at1.2.6-r3:
https://security.alpinelinux.org/vuln/CVE-2026-107891

Jira search by exact CVE/musl found no existing dedicated issue. This fix is a
bounded follow-up to the baseline checks, prepared for owner review; it does not
rewrite synchronized developers or auto-merge main.

Created SCRUM-127 under SCRUM-58/E1, High priority, owner Lahsen, S1/id15;
assignment verified and transitioned In Progress. Jira rejected initial type Bug
because this project supports Epic/Subtask/Task/Story only; retried as Task after
the failed request created nothing. No duplicate issue or sprint lifecycle change.

## Actual change and validation boundary

Add signed stable-repository minimums musl>=1.2.6-r3 and musl-utils>=1.2.6-r3 to
the existing runtime-stage apk add --no-cache --upgrade command in frontend/Dockerfile.
Pinned Node24/Nginx/Alpine baseline, nonroot UID101, read-only runtime, limits and
all prior package minimums remain. No vulnerability ignore, gate downgrade,
untrusted/edge repository, application dependency major upgrade or auth change.

Existing offline delivery tests plus required hosted complete-image build,
nonroot/read-only Nginx syntax, private HTTP/assets and unchanged High/Critical
Trivy scan must pass. No local container rebuild is claimed without an available
Linux engine; SSH to the VM still times out. Hosted checks provide the actual
image/build/scan evidence recorded below once complete.

`py -3 -B -m unittest discover -s infra/delivery -p 'test_*.py'` passes31 existing
policy tests; no new test mirroring the two package lines. `git diff --check`
passes. Normally merged accepted origin/main into local lahsen before preparing
the source patch, preserving previous dirty journals; no developer refs changed
after the verified synchronization. Main-only image rollout still requires owner
acceptance and reachable VM.

## Cost, rollback and next steps

No Azure resource or live deployment change. Normal GitHub CI minutes/image
downloads apply. Owner reviews source PR, merges main after checks, then normal
main CI/CD rebuilds the image once the VM is reachable. Verify actual deployed
SHA/packages/health; do not claim a source patch updated an unreachable VM.
Then synchronize developer branches again with that newly accepted main.

Git revert of the patch can restore its prior source for investigation, but the
older image has a known finding; retain the blocking scan and resolve the package
issue rather than ignoring it. Existing running images are not changed by this
task. No credentials/secrets logged or file/volume cleanup needed.
