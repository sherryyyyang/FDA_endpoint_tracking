#!/usr/bin/env python3
"""
PreToolUse guard: block hand-edits to pipeline-generated data.

`data/convoke.json` and `data/convoke-crosswalk.csv` are produced by the Convoke
pull pipeline (`scripts/pull_convoke.py`) and validated in CI. Editing them by hand
silently detaches the numbers from their `entity_resolution` provenance -- the exact
failure mode the provenance tiers exist to prevent. This hook stops Edit/Write/
MultiEdit against those files and points the caller at the script instead.

Wired via .claude/settings.json (PreToolUse, matcher "Edit|Write|MultiEdit").
Exit 2 blocks the tool call and surfaces the stderr message to the agent.
"""
import json
import sys
from pathlib import Path

PROTECTED = {"data/convoke.json", "data/convoke-crosswalk.csv"}


def main() -> int:
    try:
        event = json.load(sys.stdin)
    except Exception:
        return 0  # never break the session on a malformed event

    tool = event.get("tool_name", "")
    if tool not in {"Edit", "Write", "MultiEdit"}:
        return 0

    fp = (event.get("tool_input") or {}).get("file_path", "")
    if not fp:
        return 0

    try:
        rel = Path(fp).resolve().relative_to(Path.cwd().resolve()).as_posix()
    except Exception:
        rel = Path(fp).as_posix()

    if rel in PROTECTED or any(rel.endswith("/" + p) for p in PROTECTED):
        sys.stderr.write(
            f"Blocked: {rel} is pipeline-generated data.\n"
            "Do not hand-edit it -- run `python scripts/pull_convoke.py --merge pulls.json` "
            "so counts stay tied to their Convoke entity_resolution provenance, then let CI "
            "validate. See mcp/README.md.\n"
        )
        return 2

    return 0


if __name__ == "__main__":
    sys.exit(main())
