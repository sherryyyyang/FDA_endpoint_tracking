# Research Method — how the endpoint dataset was built with Claude

This document closes a deliberate gap. The Convoke *pipeline* data has always been
process-transparent — a re-runnable script ([`../scripts/pull_convoke.py`](../scripts/pull_convoke.py)),
MCP call notes ([`../mcp/README.md`](../mcp/README.md)), recorded entity ids, and a
crosswalk work-queue. The **endpoint research itself** — the 161-indication core in
[`../data/indications.json`](../data/indications.json), the "pull every primary
endpoint across every therapeutic area" work — was only *narrated* (in
[`BUILD-STORY.md`](BUILD-STORY.md)) and shipped as a finished artifact. This file
makes that half reproducible too: the directive that produced it, the record
contract each search fills, how the output is graded and validated, and exactly
what is still first-pass.

It is written so a reader can **re-run the research** — extend the atlas to a new
indication or a whole new area — and land data that passes the same CI gate the
existing rows pass.

---

## 1. The gap this closes, precisely

| Dataset | What it holds | Was it process-transparent before? |
|---|---|---|
| `data/convoke.json` | active clinical-stage program counts | **Yes** — script + MCP notes + entity ids + crosswalk |
| `data/indications.json` | the endpoint shifts, consortia, FDA actions, lead times | **No** — narrated in prose, shipped as the finished JSON |
| `data/epidemiology.json` | prevalence per 100k | partial — reconstructed by rule, sourcing tracked as pending |

The asymmetry was real: one dataset you could audit and rebuild, the other you had
to trust. What follows removes that asymmetry for the endpoint research.

---

## 2. The directive — how Claude was tasked

The research was not "find me some endpoints." It was a **structured sweep** with a
fixed unit of work and a fixed output shape, run therapeutic area by therapeutic
area. In one sentence, the standing instruction was:

> For each therapeutic area, enumerate the indications where the FDA-accepted
> **primary endpoint of a pivotal trial has shifted** (or is shifting), and for each
> one capture *what it moved from, what it moved to, which consortium's evidence
> forced it, when the FDA acted, and how much the shift changes trial cost / time /
> size* — with sources, and with the counter-cases (endpoints that *tightened*) kept
> in, not filtered out.

Three properties of that directive are what make the output a dataset rather than a
list of facts:

- **The unit is a *shift*, not a disease.** A disease with two distinct endpoint
  migrations becomes two rows (e.g. non-metastatic vs metastatic CRPC). This is why
  there are 161 rows across ~150 diseases.
- **Every row must name a consortium and an FDA action.** No shift is admitted on
  vibes; each has an evidence originator and a regulatory landing (or a dated
  *pending* landing, which is what the Signal Tracker is for).
- **Counter-cases are in scope.** Endpoints that got *harder* (the `dir: "tighten"`
  rows) are kept and rendered in rust, because a tool that only shows easing shifts
  would systematically mislead.

**Reusable rule:** a good research directive fixes the *unit of work* and the
*output schema* up front. "Enumerate shifts, one row each, these fields" is
auditable; "research endpoints" is not.

---

## 3. The record contract — what each search must fill

Every search resolves to one object in `indications.json`, typed by `Indication` in
[`../lib/types.ts`](../lib/types.ts). A row is only complete when these are present:

```jsonc
{
  "id": "mfs",                       // stable slug (also the deep-dive URL)
  "area": "oncology",               // MUST resolve against data/areas.json
  "name": "Non-metastatic CRPC (prostate)",
  "old": "Overall survival",        // the endpoint that used to win the trial
  "neu": "Metastasis-free survival",// the endpoint that wins it now
  "etype": "Time-to-event surrogate",
  "consortium": { "name": "...", "year": 2016.0, "artifact": "..." },  // evidence originator
  "fda":        { "instrument": "Approval / label", "label": "...", "year": 2018.0 },
  "later":      { "label": "...", "year": 2020.0, "before": true },     // optional second landmark
  "lead": "≈2 yr", "leadNum": 2.0,  // consortium-year → fda-year; the headline signal
  "burden": { "cost": 3, "time": 4, "size": 3, "dir": "ease" },        // trial-economics delta
  "why":  "One-sentence thesis for why the shift matters.",
  "note": "The caveat — what the FDA still requires, what's unproven.",
  "scout": ["...", "..."],          // who to look at if you act on this
  "cites": [ { "t": "Final guidance — Federal Register", "u": "https://..." } ]
}
```

The schema *is* the research checklist. If a field can't be filled from a real
source, the row isn't done — it's a lead. The validator
([`../scripts/validate_data.mjs`](../scripts/validate_data.mjs)) enforces the
non-negotiable subset: `area` must resolve, `leadNum` must be finite, and every
foreign id (signals, convoke, epi) must point at a real row.

---

## 4. Provenance grading — and the honest current coverage

The project's rule (see [`BUILD-STORY.md`](BUILD-STORY.md) §3) is that a first-pass
estimate must never visually impersonate a verified fact. Applied to the endpoint
research, coverage today is:

| Layer | Coverage | Status |
|---|---|---|
| Regulatory spine — `consortium` + `fda` on every row | **161 / 161** | populated for all rows; the shift, originator, and FDA landing are the load-bearing claims |
| Lead time — `leadNum` | **161 / 161** | derived (fda-year − consortium-year); median ≈1.5 yr, range 1–8 |
| Row-specific external citations — `cites` | **6 / 161** | the rest fall back to `DEFCITE` (generic FDA links) via `citesOf()` in [`../app/components.ts`](../app/components.ts) |
| Pipeline counts — `data/convoke.json` | **53 / 161** | Tier-1 verified, entity-id backed |
| Prevalence — `data/epidemiology.json` | 154 / 154 present, **0 / 154 sourced** | Tier-3, hardening tracked |

**Read this honestly:** the endpoint *shifts* and their FDA anchors are the strong,
load-bearing part of the dataset — every row carries a named consortium and a dated
FDA action. What is *not* yet done is **row-specific citation hardening**: only 6 of
161 rows link a primary source, and the other 155 render the generic FDA fallback.
That is the same maturity bar the prevalence layer sits at, and it is now tracked
the same way — as an explicit, reportable work queue (see §6), not a silent gap.

**Reusable rule:** grade your research output by *layer*, and state each layer's
coverage as a fraction. "161 rows, all cited" would be false; "161 rows with a
regulatory spine, 6 citation-hardened" is true and tells the next contributor
exactly where the work is.

---

## 5. Re-running the research — the recipe

To add an indication (or a whole area) and have it pass CI:

1. **Pick the unit.** One FDA-accepted endpoint *shift* = one row. If a disease has
   two, that's two rows with distinct `id`s.
2. **Fill the record contract** (§3) from primary sources. The load-bearing fields
   are `old` → `neu`, `consortium.{name,year}`, and `fda.{instrument,label,year}`.
   Set `burden.dir` to `"ease"` or `"tighten"` and score cost/time/size 1–5.
3. **Compute `leadNum`** as `fda.year − consortium.year`; write `lead` as the human
   string. A negative lead (FDA moved first) is legal — flag it in `note`.
4. **Add `cites`** with real URLs. Until you do, the row inherits `DEFCITE` and shows
   up in the citation-hardening queue (§6).
5. **Point foreign ids at real rows.** `area` against `areas.json`; if you add a
   pipeline count or prevalence, those go in `convoke.json` (via the pull script —
   never by hand; a hook blocks it) and `epidemiology.json`.
6. **Gate it.** `npm run validate` must pass, then `npm run build` and `npm test`.
   The validator rejects an unresolved `area`, a non-finite `leadNum`, or a dangling
   foreign id — so a half-finished row can't ship green.

This is the endpoint-research analogue of `pull_convoke.py --merge`: a defined
input, a defined shape, and a CI gate that refuses malformed output.

---

## 6. The citation-hardening work queue

`indications.json` now has the same auditable "what's left" surface the Convoke
crosswalk gives the pipeline data:

```bash
npm run research:status          # coverage summary across all provenance layers
npm run research:status -- --pending   # list the indications still on the DEFCITE fallback
```

The script ([`../scripts/research_status.mjs`](../scripts/research_status.mjs))
reads `indications.json`, reports per-layer coverage, and lists exactly which rows
still need a row-specific citation — turning "citation hardening in progress" from a
prose promise into a countable, checkable queue.

---

## 7. How the research reaches the product

Nothing in this dataset is hand-wired into a page. The flow is one direction and
fully declarative:

```
data/indications.json
      │  import (lib/data.ts:5)   →   export const IND
      ▼
lib/scoring.ts        buildScore · preScore · crowdLabel · easeStrength …
      ▼
app/views/*.ts        atlas · indication · whitespace · tracker
      ▼
rendered page         search, filter, sort, deep-dive — all over IND
```

Add one row to `indications.json` and it appears in the Atlas timeline, becomes
searchable, gets a deep-dive page at `#/indication/{id}`, and — if it has a pipeline
count and prevalence — enters the Whitespace ranking, with **no code change**. The
`data/` directory is the single source of truth; `lib/` and `app/` are pure
functions of it.

---

## 8. What this demonstrates

The point of the dataset is the atlas; the point of *this document* is the method.
Directing a model to produce production-grade data end-to-end is a distinct skill
from prompting it for an answer:

- **Framing the unit of work** so the output is a schema, not prose.
- **Grading provenance by layer** and reporting each layer's coverage honestly,
  including the parts that are still first-pass.
- **Enforcing the contract in CI** so malformed research can't ship green.
- **Leaving an auditable work queue** so the next pass — human or model — knows
  exactly what's done and what's pending.

The disease atlas is one instance. The method — *directive → record contract →
provenance grading → CI gate → work queue* — is the reusable part, and it is the
same discipline whether the data comes from a tool call or a research sweep.

---

*Analytical tooling, not investment advice. Coverage figures in §4 are generated by
`npm run research:status` and are current as of the dataset in `data/`.*
