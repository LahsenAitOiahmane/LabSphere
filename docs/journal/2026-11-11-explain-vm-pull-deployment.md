# Verify and explain the Azure VM deployment

Lahsen asked where continuous deployment is configured, how it starts, and how it compares with a GitHub Actions deployment over SSH.

## Commands and results

| Command | Purpose and result |
| --- | --- |
| `git fetch origin main`, `git ls-tree`, and `git show` | Confirmed the current main revision is `cd41f821215b7b57418b6bf3207b8fbd0e86c858` from PR #56. Read the CI workflow, delivery runbook, installer, systemd service and timer, token setup, and Python controller. |
| `systemctl show` and `systemctl list-timers labsphere-delivery.timer --no-pager` via SSH | Confirmed that the timer is enabled and active and that its last service invocation exited successfully. The service runs `/usr/bin/python3 -B /opt/labsphere-delivery/delivery.py` and exits after each check or deployment. |
| `git rev-parse origin/main:infra/delivery/delivery.py` and `sudo git hash-object /opt/labsphere-delivery/delivery.py` | Confirmed that the VM's installed controller matches the repository's controller at the inspected main revision. |
| `stat` on the token file | Verified root ownership and mode `0600`. Read only file metadata. |
| Filtered `journalctl` and release SHA extraction from `current.json` | Confirmed `DELIVERY_HEALTHY` for PR #56 at 13:30:33 Casablanca time and confirmed the same commit is recorded as the current release. |

## Configuration and behavior

GitHub Actions runs CI. The VM initiates CD by polling GitHub approximately every two minutes while the VM is running. The installed controller uses a read-only GitHub token and requires successful push CI for the exact current `main` commit. It builds the application images on the VM, scans them, and runs them with Docker Compose. It records the new release after the health checks pass. A candidate health failure triggers restoration of the previous application manifest.

The existing installation procedure copies the reviewed controller and unit files to the host, configures the token privately, and enables the timer. The explanation used SSH to inspect live configuration. Automatic delivery uses outbound HTTPS to GitHub. Source files for the delivery mechanism live in `infra/delivery/`. The installed controller and units are maintained separately through the operator installation procedure.

The investigation used read-only commands and changed only this journal. It added no cloud cost. There were no errors to remediate or runtime changes to roll back. For future delivery checks, inspect the timer, safe journal markers, and current release SHA.
