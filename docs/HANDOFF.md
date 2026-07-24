# Continuation Notes — Endpoint Evolution Atlas

Single entry point for continuing this project. Read this first, then `CONVOKE-STATUS.md` for technical depth.

---

## 1. What the project is

Turn FDA regulatory changes into a forward read on clinical-trial economics. When the FDA changes **what a sponsor must prove, in whom, and for how long**, it rewrites pivotal-trial cost/time/size, pulls value inflection forward, and reshapes competition. A consortium's evidence usually lands 1–5 years before the FDA acts — that lead time is the signal.

Origin case: osteoporosis moving from fracture-count to total-hip-BMD (FDA qualification Dec 2025, first surrogate under the 21st Century Cures Act).

The deliverable was originally a single self-contained `index.html`; it has since been refactored into a modular **Vite + TypeScript** app (`app/` UI, `lib/` logic, `data/` JSON) that builds to a static, GitHub-Pages-ready bundle. Behaviour is unchanged; the data and render layers are now separated and unit-tested.

---

## 2. How the current build was produced (process narrative)

The starting package had a spec, `CONVOKE-INTEGRATION.md`, describing how to join Convoke's Unmet Needs Index to the Atlas and produce a quantitative "buildability" rank. The work was: execute that spec.

**Step 1 — Read the codebase.** Extracted the three data arrays (`AREAS`, `IND`, `SIGNALS`) by evaluating the script block in Node, mapped the five UI wiring points the spec named.

**Step 2 — Discovered the spec's central assumption was wrong.** The Convoke MCP exposes only `query_program_tracker` and `query_catalyst_calendar`. There is no unmet-needs endpoint. Fetching `insights.convoke.bio/unmet-needs` returns the methodology and an empty `<tbody>` — the table renders client-side.

**Step 3 — Found the workaround in Convoke's own methodology.** They define PIP as the count of active clinical-stage programs, stage-weighted, mapped continuously across the dataset. That count is exactly what the Program Tracker serves. So PIP was **reconstructed from source** rather than copied.

**Step 4 — Bulk pull, interrupted.** Discovered `offset=99999` suppresses the row payload and returns only `total_count`, making each call cheap. Pulled 53 indications before source access ran out and the pull stopped; the remaining 101 are recorded as estimated-absent and flagged `pending`, not treated as zero.

**Step 5 — Built the integration** against the rows pulled so far, structured so the rest slots in. All five spec wiring points, plus the scoring engine.

**Step 6 — Second methodology read, second unlock.** Re-reading more carefully surfaced that Convoke's six dimensions are two different kinds of thing. PIP *and PRE* are deterministic transforms of objective inputs. Only EFF/SAF/CON/BUR are LLM judgements. So prevalence was recoverable too — it just needed epidemiology. Built the `EPI` layer for all 154 scoreable indications, taking Build from 50% to 65% of the formula.

**Step 7 — Provenance audit (user-initiated).** User challenged the CML row. Outcome below in §5 — it matters more than a single row.

---

## 3. Final product state

A modular **Vite + TypeScript** app — `app/` (UI, hash router, inline SVG/CSS), `lib/` (framework-free scoring/validation/types), `data/` (nine JSON datasets, the single source of truth) — that builds to a static, GitHub-Pages-ready bundle (~40 KB gzipped, zero runtime dependencies). Verified green: `npm run validate`, `npm test` (18 tests), and `npm run build` all pass; all routes render, no console errors, no `undefined`/`NaN` leakage.

> The prototype shipped as a single ~165 KB `index.html` with data, scoring, and render in one script — the right call for proving the idea with zero install friction. It was then refactored to the tree above; behaviour is unchanged, but the data and render layers are now separated, unit-tested, and enforced by a validator in CI. `index.html` is now a small Vite entry point that loads `app/main.ts`. See [`BUILD-STORY.md`](BUILD-STORY.md) §11 for the refactor narrative.

**Four surfaces:**

| Route | Surface |
|---|---|
| `#/atlas/{area}` | Accordion timeline, 161 indications, 15 therapeutic areas |
| `#/indication/{id}` | Deep dive per indication |
| `#/whitespace` | **New** — Whitespace Explorer, sortable buildability table |
| `#/tracker` | 15 forward-looking signals staged 1→4 |

**Content:** 161 indications · 15 areas · 15 signals · ~13 counter-cases (endpoint *tightened*, rendered in rust, deliberately kept for credibility).

**New in the current build:**
- Whitespace Explorer with prevalence / US patients / PRE / rarity-band columns, a prevalence-band filter (mirrors Convoke's own filter), a Balanced vs Rare-disease-fund strategy toggle, and a coverage meter
- Epidemiology & scale panel on every indication page, with RDEP callout
- Opportunity sort on the Atlas (Timeline / BUILD / Least crowded) + BUILD chip as a fourth lane metric
- Tracker Space/Build derived from real program counts, with `was: X` badges where data overturns the original qualitative read

---

## 4. Data provenance — three different trust levels

**This is the most important section for anyone continuing the work.** The site mixes three grades of data and they must not be conflated.

### Tier 1 — Verified, from Convoke (trust it)
Active clinical-stage program counts for **53 of 154** scoreable indications. Real MCP calls, entity IDs recorded, re-runnable. Every match hand-checked against the returned `entity_resolution` block.

### Tier 2 — Reconstructed by defensible rule (trust the method, check the inputs)
- **PIP** — log-mapped from Tier-1 counts using Convoke's stated rule. Log because counts span 8–1,028; linear would crush the rare tail into one bucket.
- **PRE** — log-mapped from Tier-3 prevalence using Convoke's stated rule. Spans 0.25–48,000 per 100k.

Absolute PIP/PRE values will **not** match Convoke's published scores, because theirs are mapped across 2,443 diseases and these across 154.

### Tier 3 — First-pass estimates, NOT sourced (audit before relying on)
Prevalence per 100,000 for all **154** indications, in the `EPI` table. Assembled from general epidemiology knowledge. **Not Convoke values. Not citation-hardened.** Only PH1 was spot-checked in advance (NORD/Alnylam: 1–3 per million, <1,000 US patients).

Also Tier 3: the ~150 first-pass indication entries inherited from the original build, and all trial-burden ratings.

### Not available at all
**EFF, SAF, CON, BUR** — LLM-scored judgements with no external input to recompute from. Need a CSV export from `contact@convoke.bio`. Build therefore runs on **65% of the formula** and reports its own coverage.

---

## 5. Findings worth carrying forward

**The provisional score's blind spot.** CML currently tops the Build table. **CML is close to a solved disease.** The formula has no measure of whether a disease is already well treated — that's EFF, the heaviest term at 25%. High scores in well-served indications are artefacts. This warning renders on the Explorer; keep it there until EFF loads.

**The CML provenance audit (do this to more rows).** User challenged three numbers on that row. Results:
- *41 active programs* — real Convoke data, exact-match entity 377259, re-runnable. Solid.
- *25 per 100k prevalence* — my estimate, unsourced when written. It survives checking but by luck: SEER puts ~76,700 people living with CML in the US in 2023 (~23/100k), while the 2025 *Am J Hematol* CML update models 150,000+ by 2024 (~45/100k). **A live 2× disagreement in the literature that I picked a side in without knowing.**
- *84k US patients* — **not a data point.** Pure arithmetic: `25 ÷ 100,000 × 335,000,000`. Reads like a count, isn't one. SEER's actual count is 76,692.

Two implications. First, 153 other rows have had no such audit. Second, correcting CML toward the higher figure *raises* its already-suspect #1 rank — confirming the problem with that row is the missing EFF, not prevalence.

**Entity resolution traps.** Convoke returns confident matches at the wrong granularity. `"Colon Cancer"` resolved at confidence 1.0 to a **3-program** node; Colorectal Cancer has **623**. Always hand-check `entity_resolution`. Nine rows are tagged `match:"broad"` because the Convoke node is wider than the Atlas row (`pcr, mfs, dfs-colon, nsclc-neo, melanoma-adj, rcc-adj, neuroblastoma, als, migraine`) — crowding is **overstated** for those settings.

**Corrections to the site's own first-pass reads.** PSC was called "Open" whitespace — it has 12 clinical-stage programs, three in Phase 3 (elafibranor, vedolizumab, norUDCA). The *endpoint* is unsolved; the *field* isn't empty. NfL/neuro called Open → ALS alone has 73. MRD-heme called Moderate → CLL+AML+ALL total 486.

**The ultra-orphan tier is where the thesis lives, and it's un-pulled.** Nine indications sit under 1 per 100,000: ALS-SOD1, C3 glomerulopathy, RPE65 IRD, beta-thalassemia, TTP, atypical HUS, hATTR polyneuropathy, PH1, cystinosis. **Only ALS-SOD1 has a pipeline pull.** PH1 is the sole RDEP-eligible row (~838 US patients). Coverage is skewed toward crowded oncology, so **no row currently reads "Open"** — a sampling artefact, not a fact about the world.

---

## 6. Code map (now split across `lib/` and `app/`; symbols unchanged)

```
CONVOKE            pipeline data, 53/154, with entity IDs + match quality
EPI                prevalence + genetic flag, 154/154
CONVOKE_EXCLUDE    7 cross-cutting rows (tissue-agnostic, vaccines-general)
DISEASES           empty — for the ~2,300 non-Atlas diseases
CONVOKE_META       pull date, source, method

pipScore/preScore  log-scale mappings
BANDS              Ultra-orphan/Rare/Uncommon/Common/Widespread (1/50/500/5000 per 100k)
rdepEligible       genetic AND <1,000 US patients
crowdLabel         Open ≥5, Moderate 3–4, Crowded ≤2 (absolute, do NOT rebase to sample)
easeStrength       tightening returns negative, clamped out of BUILD, surfaced as risk flag
buildScore         renormalises over available terms, reports coverage % + missing
WEIGHTS/STRATEGY   Balanced vs rare (PRE 0.15→0.05, +10 RDEP), setStrategy()
signalBuild        + SIGNAL_INDS, links 11 of 15 signals to indications

wsMini/wsBox/epiBox/buildChip    renderers
renderWhitespace                 the Explorer
```

---

## 7. Next steps, in priority order

1. **Restore access to the program-count source**, then pull the remaining 101. Start with the **nine Ultra-orphan rows** (only 1 covered), then `raremetab` (21), `heme` (10), `nephrology` (7). One call each:
   ```
   query_program_tracker(indication=<convoke_name>, status="active",
                         min_phase="phase_1", offset=99999)
   ```
   Read `total_count`, then merge it with `python scripts/pull_convoke.py --merge pulls.json` (which updates `data/convoke.json` + the crosswalk; a write-guard hook blocks hand-edits). Everything recalculates automatically. Target names + entity IDs + pull status are in `data/convoke-crosswalk.csv`. **Hand-check `entity_resolution` every time.**

2. **Request the Unmet Needs export** from `contact@convoke.bio`. Only **EFF, SAF, CON** are still needed — PIP and PRE are reconstructed. Dropping them into `CONVOKE` entries takes Build 65% → 100%, no code change. Their `prevalence_per_100k` would also replace the Tier-3 estimates.

3. **Citation-harden `EPI`** — add a `src` field (figure + citation + a note where sources conflict, as with CML). Start with rows that drive rankings, not all 154. Orphanet/GARD/NORD cover the rare tail well. *This was offered and not done — it is the highest-value unfinished item.*

4. **Citation-hardening pass** on the ~150 first-pass indication entries (dates, consortium attributions).

5. **Live sponsor lists** — the Program Tracker already returns organizations and modalities, so "who to scout" can become real company lists. One richer call per indication.

6. **Port to React**, split `AREAS`/`IND`/`SIGNALS`/`EPI`/`CONVOKE`/`DISEASES` into JSON. The single-file design is at its practical limit at 165KB.

---

## 8. File inventory

| File | Purpose |
|---|---|
| `app/`, `lib/`, `data/` | **The product.** Modular Vite + TS app; `data/*.json` is the source of truth. |
| `HANDOFF.md` | This file. Entry point. |
| `CONVOKE-STATUS.md` | Technical detail on the Convoke integration, the spec corrections, and the prevalence layer. |
| `convoke-crosswalk.csv` | All 161 rows → Convoke name, entity ID, program count, prevalence, US patients, genetic, RDEP, pull status. The work queue. |
| `endpoint-evolution-atlas.skill` | Installable skill bundling the site + all reference docs, so the project can be rebuilt or extended. |

Carry forward from the original package: `CONVOKE-INTEGRATION.md` (original design spec — formula, weights, strategy variants; its **data-availability claims are superseded** by `CONVOKE-STATUS.md`) and `fda-signal-workflow.md` (the analytical playbook — signal taxonomy, sourcing, thesis chain).

---

## 9. Standing constraints

- Never let a partial score read as a full buildability rank.
- Do not rebase the Open/Moderate/Crowded thresholds to the current sample.
- Keep the counter-cases (tightened endpoints) — they are a credibility feature.
- Keep the provenance tiers visible in the UI. Tier 3 numbers must never render as if they were Tier 1.
- Analytical research, not investment advice. BUILD is a prioritisation heuristic, not a recommendation.
