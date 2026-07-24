#!/usr/bin/env python3
"""
Convoke Program Tracker → data/convoke.json pipeline.

The Atlas reconstructs Convoke's Pipeline (PIP) dimension from the raw count of
active clinical-stage programs per indication. Those counts come from the Convoke
Program Tracker MCP tool `query_program_tracker`. This script does the *data
plumbing* around that call: it lists what still needs pulling, and merges pulled
counts into data/convoke.json while updating the crosswalk.

The MCP call itself (one cheap request per indication) is:

    query_program_tracker(
        indication=<convoke_name>,
        status="active",
        min_phase="phase_1",
        offset=99999,          # suppresses the row payload; returns only total_count
    )

Read `total_count` for the program count and hand-check `entity_resolution`
(confidence + granularity) before trusting the match — the resolver will return a
confident match at the wrong granularity (e.g. "Colon Cancer" → a 3-program node
when Colorectal Cancer has 623). Tag such rows "broad".

Usage:
    python scripts/pull_convoke.py --pending          # list indications still needing a pull
    python scripts/pull_convoke.py --merge pulls.json # merge new counts, update convoke.json + crosswalk

pulls.json format (one object; values are [convoke_name, entity_id, programs, match]):
    { "ph1": ["Primary Hyperoxaluria Type 1", 366123, 7, "exact"], ... }
"""
from __future__ import annotations
import argparse, csv, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONVOKE_JSON = ROOT / "data" / "convoke.json"
CROSSWALK = ROOT / "data" / "convoke-crosswalk.csv"


def _entry(cname: str, cid: int, programs: int, match: str) -> dict:
    """Mirror the K() constructor in the app: LLM-scored dims stay null until exported."""
    return {
        "cname": cname, "cid": cid, "programs": programs, "match": match, "late": None,
        "eff": None, "pre": None, "saf": None, "con": None, "composite": None, "rank": None,
    }


def list_pending() -> list[tuple[str, str]]:
    rows = list(csv.DictReader(CROSSWALK.open()))
    return [(r["atlas_id"], r["convoke_name"]) for r in rows if r["status"] == "pending pull"]


def merge(pulls: dict) -> None:
    convoke = json.loads(CONVOKE_JSON.read_text())
    for aid, (cname, cid, programs, match) in pulls.items():
        convoke[aid] = _entry(cname, int(cid), int(programs), match)
    CONVOKE_JSON.write_text(json.dumps(convoke, indent=2) + "\n")

    rows = list(csv.reader(CROSSWALK.open()))
    hdr, body = rows[0], rows[1:]
    for r in body:
        if r[0] in pulls:
            cname, cid, programs, match = pulls[r[0]]
            r[4], r[5], r[7], r[8] = str(cid), str(programs), match, "pulled"
    with CROSSWALK.open("w", newline="") as f:
        csv.writer(f).writerows([hdr, *body])
    print(f"merged {len(pulls)} indications · convoke.json now has {len(convoke)} entries")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pending", action="store_true", help="list indications still needing a pull")
    ap.add_argument("--merge", metavar="PULLS.JSON", help="merge new counts into convoke.json + crosswalk")
    args = ap.parse_args()

    if args.pending:
        pending = list_pending()
        print(f"{len(pending)} pending:")
        for aid, cname in pending:
            print(f"  {aid:16s} -> {cname}")
    elif args.merge:
        merge(json.loads(Path(args.merge).read_text()))
    else:
        ap.print_help()
    return 0


if __name__ == "__main__":
    sys.exit(main())
