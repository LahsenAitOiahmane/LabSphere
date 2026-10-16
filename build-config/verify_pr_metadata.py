"""Offline PR-title linkage check; never execute or print untrusted PR text."""

import json
import os
from pathlib import Path
import re
import sys


REPOSITORY = "LahsenAitOiahmane/LabSphere"
KEY = re.compile(r"(?<![A-Za-z0-9_-])SCRUM-[1-9][0-9]{0,9}(?![A-Za-z0-9_-])")
DEPENDABOT_ID = 49699333


def validate_event(event):
    """Return sorted unique keys, or an empty tuple for verified Dependabot PRs."""
    if not isinstance(event, dict):
        raise ValueError("Expected a GitHub pull-request event object")
    try:
        repository = event["repository"]["full_name"]
        pr = event["pull_request"]
        base = pr["base"]
        head = pr["head"]
        author = pr["user"]
        title = pr["title"]
        if repository != REPOSITORY or base["repo"]["full_name"] != REPOSITORY:
            raise ValueError("Unexpected target repository")
        if base["ref"] != "main":
            raise ValueError("This check applies only to PRs targeting main")
        if not isinstance(title, str) or not title or len(title) > 512:
            raise ValueError("Missing or invalid PR title")
        if any(ord(character) < 32 or ord(character) == 127 for character in title):
            raise ValueError("Control characters are not allowed in PR titles")
        is_dependabot = (
            author["login"] == "dependabot[bot]"
            and type(author["id"]) is int
            and author["id"] == DEPENDABOT_ID
            and author["type"] == "Bot"
            and head["repo"]["full_name"] == REPOSITORY
            and isinstance(head["ref"], str)
            and head["ref"].startswith("dependabot/")
            and len(head["ref"]) > len("dependabot/")
        )
    except (KeyError, TypeError) as error:
        raise ValueError("Incomplete or malformed PR metadata") from error
    if is_dependabot:
        return ()
    keys = tuple(sorted(set(KEY.findall(title))))
    if not keys:
        raise ValueError("Add a real SCRUM-number to the PR title (not CAC or a placeholder)")
    return keys


def main():
    try:
        if os.environ.get("GITHUB_EVENT_NAME") != "pull_request":
            raise ValueError("A pull_request event is required")
        event_file = Path(os.environ["GITHUB_EVENT_PATH"])
        if event_file.stat().st_size > 4 * 1024 * 1024:
            raise ValueError("PR event is unexpectedly large")
        keys = validate_event(json.loads(event_file.read_text(encoding="utf-8")))
    except (ValueError, TypeError, KeyError, OSError, UnicodeError):
        # Neither raw event data nor exception messages belong in CI logs.
        print("PR linkage failed: use a valid SCRUM-number in the title; check event metadata.", file=sys.stderr)
        return 1
    print("PR linkage: " + (", ".join(keys) if keys else "verified Dependabot exception"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
