# Convoke MCP integration

The Atlas's pipeline data (the `Programs` and `Whitespace /7` columns, and the
pipeline term of the BUILD score) is reconstructed from the **Convoke Program
Tracker**, reached over MCP.

## Tools used

The Convoke MCP server exposes two tools; the Atlas uses one:

| Tool | Used for |
|------|----------|
| `query_program_tracker` | active clinical-stage program counts, one row per drug+indication |
| `query_catalyst_calendar` | (not used yet) congresses and readout events |

There is **no** unmet-needs endpoint over MCP — the EFF/SAF/CON/PRE/composite
scores live only in Convoke's product and require a CSV export. That is why the
BUILD score runs on 65% of the formula; see [`../docs/CONVOKE-STATUS.md`](../docs/CONVOKE-STATUS.md).

## The query

One cheap call per indication:

```python
query_program_tracker(
    indication=<convoke_name>,
    status="active",
    min_phase="phase_1",
    offset=99999,          # suppresses the row payload → returns only total_count
)
```

- Read **`total_count`** — that is the active clinical-stage program count.
- Inspect **`entity_resolution`** every time. The resolver returns a confident
  match even at the wrong granularity (`"Colon Cancer"` → a 3-program node when
  Colorectal Cancer has 623). When the matched node is broader than the Atlas row
  (adjuvant settings, disease subtypes), tag the row `"broad"` — crowding is then
  overstated for that specific setting and the UI flags it.

## Wiring a pull into the data

The counts land in [`../data/convoke.json`](../data/convoke.json), keyed by Atlas
indication id, in the shape the app's `K()` constructor produced:

```json
"ph1": { "cname": "Primary Hyperoxaluria Type 1", "cid": 366123, "programs": 7,
         "match": "exact", "late": null, "eff": null, "pre": null, "saf": null,
         "con": null, "composite": null, "rank": null }
```

Use the pipeline script to list what's outstanding and to merge new pulls safely:

```bash
python scripts/pull_convoke.py --pending          # 101 indications still to pull
python scripts/pull_convoke.py --merge pulls.json  # merge counts, mark crosswalk pulled
```

Everything downstream (PIP score, crowding label, BUILD, coverage meter)
recomputes automatically from `convoke.json` on the next build — no code change.

## Coverage today

53 of 154 scoreable indications are pulled. The full work queue — every pending
indication with its target Convoke name, entity id, and pull status — is in
[`../data/convoke-crosswalk.csv`](../data/convoke-crosswalk.csv).
