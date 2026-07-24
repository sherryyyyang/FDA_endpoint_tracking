# Build Story — from a question to a shipped page

This is the making-of. It walks the whole arc: how the question was framed, how research turned into a data model, why the interface is shaped the way it is, and how the key insights were distilled and surfaced. If you want to build a rigorous single-page analytical tool of your own, this is the reusable pattern — the disease data is just the example carrying it.

The order below is roughly the order the work happened, because the sequence *is* the method: **question → objective → research → data structure → features → filters → insights → surfaces.** Skipping ahead to "build the HTML" is the most common way these tools end up pretty and wrong.

---

## 1. Start with the question, not the interface

Before any code, one sentence had to be true and non-obvious:

> **When the FDA changes what a sponsor must prove, it rewrites trial economics — and the evidence that forces the change is usually visible years earlier.**

That sentence does three things a good framing question should:

- It names a **change** (endpoint shifts), not a static state. Static landscapes are already a crowded category.
- It implies a **measurable quantity** (lead time between consortium evidence and FDA action).
- It has a **decision attached** — where to build a program — so every feature can be judged by whether it helps make that decision.

**Reusable rule:** if you can't say who acts differently after using the tool, you're building a dashboard, not an instrument. Write the one-sentence thesis first and keep it at the top of the README. Everything downstream is in service of it.

---

## 2. Turn the question into an objective you can test

The question became a concrete objective:

> Rank indications by **buildability** — the intersection of (a) an easing endpoint, (b) an empty competitive field, and (c) a population where a rare-disease regulatory path applies.

This is falsifiable. Each of the three factors has a source and a scale, which means the ranking can be checked, argued with, and corrected. The objective also drew the boundary of the project: it is *analytical prioritisation*, explicitly **not** investment advice — a line repeated in the UI so the score is never mistaken for a recommendation.

**Reusable rule:** the objective should force a data schema. "Rank by buildability" immediately demands three measurable inputs. If your objective doesn't imply its own columns, it's still a slogan.

---

## 3. Research: gather the evidence, and treat provenance as a first-class feature

Research here meant assembling three very different kinds of input, and the most important design decision of the whole project came out of this phase: **not all data is equally trustworthy, and the tool must show that.**

Three grades emerged:

- **Tier 1 — verified.** Active clinical-stage program counts pulled from a real source (the Convoke Program Tracker), each with a recorded entity ID so the pull is re-runnable and auditable.
- **Tier 2 — reconstructed by rule.** Where a number couldn't be pulled directly, it was rebuilt from a *stated methodology* rather than guessed. Pipeline and prevalence scores are deterministic log-mappings of objective inputs — reproducible given the input.
- **Tier 3 — first-pass estimates.** Prevalence figures assembled from general epidemiology, not yet citation-hardened.

Two research lessons generalised into engineering:

1. **The spec's central assumption was wrong, and finding that out early saved the project.** The plan assumed a rich "unmet needs" table could be pulled from an API. It couldn't — that table renders client-side and the API exposes only two endpoints. Rather than fake it, the methodology page was re-read, which revealed that one key score was *defined as* a count the API does serve. So the metric was **reconstructed from its own source** instead of copied. Read the primary methodology before you trust a derived number.
2. **Confident matches can be wrong at the wrong granularity.** An entity resolver returned "Colon Cancer" at confidence 1.0 — pointing at a 3-program node when the intended node had 623. A 200× error dressed as a clean match. Every resolution was therefore hand-checked, and rows where the match is broader than intended are tagged `broad` in the UI.

**Reusable rule:** provenance is not metadata you bolt on at the end. It's a column. Decide your trust tiers during research and design the interface so a Tier-3 estimate can never visually impersonate a Tier-1 fact.

---

## 4. Structure the data so the dropdown writes itself

With inputs gathered, the next step was shape. The interface's dropdown and its data model are the same decision viewed from two sides — get the schema right and the controls fall out of it.

The data lives in a small set of plain JavaScript objects at the top of `index.html`, each with one job:

| Object | Holds | Coverage |
|---|---|---|
| `AREAS` | the 15 therapeutic areas | the **dropdown's option list** |
| `IND` | 161 indications: the shift, consortium, FDA path, burden, sources | the atlas lanes and deep-dive pages |
| `SIGNALS` | 15 forward-looking signals, staged 1→4 | the tracker |
| `CONVOKE` | verified program counts (53/154) with entity IDs and match quality | Tier-1 pipeline data |
| `EPI` | prevalence per 100k + genetic flag (154/154) | Tier-3 epidemiology |
| `BANDS` | rarity thresholds (Ultra-orphan / Rare / Uncommon / Common / Widespread) | the band filter |
| `WEIGHTS` / `STRATEGY` | scoring presets (Balanced, Rare-disease fund) | the strategy toggle |
| `DISEASES` | empty, reserved for the non-atlas universe | future |

Notice the pattern: **the therapeutic-area dropdown is literally `AREAS` rendered as `<option>`s**, and each indication carries an `area` key that ties it back. The dropdown isn't a UI afterthought — it's the primary axis of the data model made selectable. Because every indication references its area by id, filtering to an area, counting per area, and building the option list are all the same one line of data, read three ways.

**Reusable rule:** make each control a projection of one field. If a filter needs bespoke logic that doesn't correspond to a field, either the field is missing or the filter shouldn't exist. Model the data so the dropdown is a view of it, not a parallel structure you keep in sync by hand.

---

## 5. Build the scoring engine before the features

The temptation is to render first and score later. Doing it in that order produces a UI that lies when data is missing. So the engine came first, and it was built around one principle: **degrade honestly.**

- `pipScore` and `preScore` are **log-scale** mappings, because the underlying counts span three-plus orders of magnitude (programs from 8 to 1,028; prevalence from 0.25 to 48,000 per 100k). A linear map would crush the entire rare tail into a single indistinguishable bucket — and the rare tail is where the thesis lives.
- `crowdLabel` uses **absolute thresholds** (Open ≥5 programs, Moderate 3–4, Crowded ≤2), deliberately *not* rebased to the current sample. Rebasing to a skewed sample would manufacture "open" fields that aren't.
- `buildScore` **renormalises over whatever terms are present** and returns its own `coverage` percentage plus the list of missing dimensions. When the LLM-scored terms are absent, it reports "65% of the formula," not a silently depressed number.
- `easeStrength` returns a negative value for *tightening* endpoints, which is clamped out of the build score but surfaced separately as a risk flag — so counter-cases stay visible instead of being deleted.

**Reusable rule:** a score that can't describe its own completeness will be trusted more than it deserves. Compute coverage alongside every result and refuse to hide it.

---

## 6. Add features as answers to "so what?"

Each surface exists because a specific reader has a specific next question. The four were added in this order, each answering the previous one's "so what?":

1. **Atlas** answers *what changed and when.* An accordion timeline per therapeutic area, with four at-a-glance metrics per lane and the consortium-to-FDA lead time made explicit.
2. **Indication deep dive** answers *is this specific one real?* The full evidence chain — shift, consortium signal, regulatory path, caveats, sources, who to scout, trial-burden estimate, epidemiology-and-scale panel.
3. **Whitespace Explorer** answers *which of these is worth building?* The buildability ranking across every scoreable indication.
4. **Signal Tracker** answers *what's next, before it's official?* Fifteen signals staged by nearness to an FDA action, with stage 1–2 flagged as the alpha zone.

**Reusable rule:** order your views by the reader's question chain, not by what's easiest to render. Each view should hand the reader to the next one.

---

## 7. Add filters that mirror how the reader already thinks

Filters were not added to show off. Each one corresponds to a question a domain reader actually asks, and — crucially — **mirrors the vocabulary of the source domain** so the tool feels native.

- **Therapeutic-area dropdown** — the primary cut. Also offers "All areas" for one combined timeline.
- **Atlas sort** — *Timeline* (chronology), *Opportunity (BUILD)* (ranked by score), *Least crowded* (ranked by whitespace). Three different questions over the same lanes.
- **Rarity-band filter** on the Explorer — Ultra-orphan → Widespread, using the *same thresholds the source's own prevalence filter uses*, so a reader coming from that source lands on familiar ground.
- **Strategy toggle** — *Balanced* vs *Rare-disease fund* (which down-weights prevalence and adds a bonus for regulatory-advantaged rows). Two funds would genuinely rank these differently; the toggle makes that explicit instead of baking one worldview in.

Two design choices keep filters honest. Rows without pipeline coverage still appear in the Explorer — marked `pending` and sunk below scored rows — because hiding them would have made the ultra-orphan tier (the whole point) invisible. And a **coverage meter** sits above the table so the reader always knows what fraction of the universe is actually scored.

**Reusable rule:** borrow the filter vocabulary of the domain you're modelling. A filter that matches how the reader already slices the world needs no explanation; a clever one you invented needs a tooltip and still gets misread.

---

## 8. Distil the key insights — and put the caveat next to the number

Ranking everything produces a table. The value is in the two or three findings that survive scrutiny, and in being loud about the ones that don't. A few that shaped the final build:

- **The blind spot, surfaced on purpose.** With the LLM-scored "how well-treated is this disease already" term absent, a nearly-solved disease (CML) floats to the top of the buildability table. That's an artefact of missing data, not an opportunity — so the warning is **rendered directly on the Explorer**, right where the misleading rank appears, not buried in a footnote.
- **First-pass reads that the data overturned.** Several fields the original build called "open whitespace" turned out crowded once real program counts landed (PSC has 12 clinical-stage programs, three in Phase 3; ALS alone carries 73). Where data contradicts an earlier qualitative guess, the UI shows a `was: X` badge — the correction is part of the story, not a silent overwrite.
- **The finding hiding in the sampling bias.** No row currently reads "Open," but that's because the pulled sample skews toward crowded oncology — not because the world has no empty fields. The ultra-orphan tier, where open fields should appear, is almost entirely un-pulled. Naming the bias *is* the insight.

**Reusable rule:** the strongest credibility move is to render your own caveat next to the number it undermines. A tool that flags its own weakest ranking is trusted on its strong ones.

---

## 9. What each surface contains — the content contract

For anyone extending the tool, here is what each surface is responsible for, so new data lands in the right place.

**Atlas (`#/atlas/{area}`)** — one lane per indication: old→new endpoint, endpoint type, consortium + year, FDA action + date, lead time, four metric chips (including BUILD), and a rust marker for tightening counter-cases. Header adapts to the selected area or "All areas."

**Whitespace Explorer (`#/whitespace`)** — the coverage meter, band filter, strategy toggle, and the sortable table: *Disease · Endpoint · Prevalence /100k · US patients · PRE /7 · Band · Programs · Whitespace /7 · Build /100.* Plus the standing blind-spot warning.

**Signal Tracker (`#/tracker`)** — 15 cards staged 1→4 by nearness to an FDA action, each linking to the indications it touches, filterable by stage.

**Indication deep dive (`#/indication/{id}`)** — the shift, consortium signal, regulatory path, caveat, sources, who to scout, trial-burden estimate, and an epidemiology-and-scale panel with an RDEP callout where the row is genetic and under ~1,000 US patients.

---

## 10. Ship it so anyone can run and extend it

The last decisions were about reach, and they all pointed the same way: **remove every barrier between a curious person and a running copy.**

- **One file, no build.** Vanilla JS, inline SVG and CSS, hash routing. No `npm install`, no bundler, no backend, no API key to *view* the site. Clone and open, or push to GitHub Pages and it's live.
- **Data at the top, in plain objects.** Anyone can fork it, replace `AREAS`/`IND`/`CONVOKE`/`EPI` with their own domain, and keep the entire scoring-and-rendering layer. Adding a single program count recomputes every surface automatically.
- **A crosswalk as the work queue.** `data/convoke-crosswalk.csv` lists all 161 rows with source name, entity ID, counts, and pull status — so the next contributor knows exactly what's done and what's pending.
- **Honest about its limits.** The 65%-of-formula coverage, the three provenance tiers, and the "not investment advice" line are all visible in the product, so the tool earns trust by disclosing rather than by polishing over the gaps.

**Reusable rule:** the ceiling on a tool's usage is set by its install friction and its honesty, far more than by its features. A single self-contained file that tells the truth about its own data will out-adopt a slick app that hides its seams.

---

### The pattern, in one line

**Frame a decision-shaped question → let the objective dictate the schema → grade your data by trust → make each control a view of one field → score before you render and degrade honestly → surface the caveat next to the number → ship one file with the data on top.** The disease atlas is one instance of it; the pattern travels.

---

## 11. Update — from one file to a modular codebase

The prototype above shipped as a single ~165 KB `index.html`: data objects, scoring, renderers, and router all in one script. That was the right call for *proving the idea* with zero install friction. Once the analysis was credible, the discipline that lived in prose moved into code:

- **Data split from render.** The data objects became nine JSON files under `data/`; `lib/` holds the framework-free logic (scoring, validation, types) and `app/` holds the UI (views, router, components). Same behaviour, now diffable and testable.
- **Discipline enforced by tooling.** A validator (referential integrity, no-NaN, provenance) gates the build and CI; a write-guard hook blocks hand-edits to pipeline-generated data; untrusted citation text is escaped and link schemes allowlisted; unit + jsdom smoke tests keep "all routes render, no NaN leakage" true continuously.

**Reusable rule:** ship the monolith to prove it, then modularise to sustain it — and once modular, let a validator and CI *enforce* the invariants you previously only promised in the README.
