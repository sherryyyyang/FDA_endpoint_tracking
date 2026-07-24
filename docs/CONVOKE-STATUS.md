# Convoke Integration — Build Status

Built against `CONVOKE-INTEGRATION.md`. This records what changed, what the spec assumed that turned out not to hold, and what remains.

---

## 1. The spec's core assumption did not hold

The original spec assumed the Unmet Needs Index (BUR/EFF/PRE/SAF/CON/PIP/composite/rank, ~2,443 diseases) could be retrieved programmatically. It cannot — that data is not exposed over the API.

The Convoke MCP server exposes exactly two tools:

- **`query_program_tracker`** — drug development programs, one row per drug+indication, filterable by phase/status/modality/target/organization
- **`query_catalyst_calendar`** — congresses and readout events

There is no unmet-needs endpoint. The published table at `insights.convoke.bio/unmet-needs` renders client-side; fetching it returns the methodology text and an empty `<tbody>`.

**What rescued the integration:** the methodology page defines PIP as *the number of active clinical-stage programs, stage-weighted, mapped continuously across the dataset from no active programs (7) to the highest number of active programs (0)*. That count is precisely what `query_program_tracker` serves. So PIP is **reconstructed from its own source** rather than copied.

**Split of what is now available:**

| Dimension | Status | Route |
|---|---|---|
| PIP (pipeline / whitespace) | ✅ reconstructed from source | Program Tracker MCP |
| Raw active program count | ✅ live | Program Tracker MCP |
| EFF, PRE, SAF, CON, BUR | ❌ unavailable | LLM-scored; needs CSV export from the site |
| composite, rank | ❌ unavailable | derived from the above |

EFF/PRE/SAF/CON are LLM-generated scores that exist only inside Convoke's product. Getting them means a CSV export or a custom pull — worth emailing `contact@convoke.bio`, which the methodology page invites for custom analysis.

---

## 2. Blocker: source access is limited

The bulk pull could not be completed — the program-count source was not fully accessible in this build environment, so it stopped partway. **53 of 154 scoreable indications were retrieved; the remaining 101 are estimated as absent (no count) and flagged `pending`, not treated as zero.** The 101 are queued in the crosswalk with `status: pending pull`; each needs one query once access is restored:

```
query_program_tracker(indication=<convoke_name>, status="active",
                      min_phase="phase_1", offset=99999)
```

`offset=99999` is a deliberate trick: it suppresses the row payload and returns only `total_count`, making each call cheap in context. Read `total_count`, then merge it via `scripts/pull_convoke.py --merge` (which writes `data/convoke.json` and the crosswalk) — every surface recalculates automatically on the next build.

> **Caveat.** Until those 101 are pulled, their whitespace is unknown, not open. The UI marks them `pending` and sinks them below scored rows so an un-retrieved row never reads as an empty field.

---

## 3. What was built

### Data layer (`data/*.json`, loaded by `lib/data.ts`)
- **`CONVOKE`** — 53 entries: `{cname, cid, programs, match, late, eff, pre, saf, con, composite, rank}`. Convoke entity IDs recorded so re-pulls are unambiguous.
- **`CONVOKE_EXCLUDE`** — the 7 cross-cutting rows (tissue-agnostic TMB/MSI/NTRK/RET/BRAF, early-stage solid tumors, vaccines-general), excluded from buildability by design with a reason string surfaced in the UI.
- **`DISEASES`** — empty array, ready for the non-Atlas universe.
- **`UNMET_LOADED`** — auto-detects whether the unmet-need dimensions are present and flips scoring from provisional to full.

### Scoring
- `pipScore(n)` — **log-scale** mapping, not linear. Counts span 8 to 1,028; a linear map would compress every rare disease into one indistinguishable bucket.
- `crowdLabel` — spec thresholds held at absolute scale (Open ≥5, Moderate 3–4, Crowded ≤2), deliberately *not* rebased to the current skewed sample.
- `easeStrength` — tightening returns a negative value, clamped out of BUILD but surfaced separately as a risk flag, per spec.
- `buildScore` — full formula with tunable `W` weights. With unmet-need dims absent it computes a **provisional score over the two available terms, renormalised to 0–100** and labelled `W×E`, rather than silently reporting a depressed full score.
- `signalBuild` + `SIGNAL_INDS` — links the 15 tracker signals to their atlas indications.

### UI (all five spec wiring points)
1. **`ws-mini`** (atlas drawer) — live: N programs · whitespace X/7 · Space tag · score.
2. **`.ws` box** (indication page) — full panel with program count, Phase 3+ where pulled, PIP, Space, Build, the Convoke node name, and broad-match / tightening / provisional flags.
3. **Tracker `crowd`/`build`** — derived from real counts where coverage exists; keeps the qualitative read with a `first-pass` tag where it doesn't, and shows a **`was: X`** badge wherever data contradicts the original guess.
4. **Opportunity sort** — new sort bar on the Atlas (Timeline / Opportunity BUILD / Least crowded), plus BUILD as a fourth mini-metric chip on every lane.
5. **Whitespace Explorer** — new route `#/whitespace`, in the top nav. Sortable table, coverage meter, endpoint badges (teal easing / rust tightened / grey no change).

---

## 4. Findings that contradict the first-pass reads

The spec's own sanity check predicted PSC would rise and crowded races would fall. Half of that held.

- **PSC is not open.** The tracker called it Open whitespace. It has **13 active programs (12 clinical-stage), three in Phase 3** — elafibranor, vedolizumab, norUDCA. The *endpoint* is still unsolved; the *field* is not empty. Those are different claims and the site conflated them.
- **NfL / neurodegeneration was called Open.** ALS alone carries 73 active programs. Re-reads Crowded.
- **MRD in heme was called Moderate.** CLL + AML + ALL total 486 active programs. Re-reads Crowded.
- **ctDNA across solid tumors** was called Crowded and stays Crowded — 2,415 programs across the four linked tumor types.

### The provisional score's blind spot — read this before ranking on it
CML currently tops the Build table (68/100): a moderate 41 programs plus an easing endpoint. **CML is close to a solved disease.** Residual burden after imatinib-era standard of care is low, so a loaded EFF — the single heaviest term at 25% — would push it far down. The provisional score has *no measure of whether a disease is already well treated*. High provisional scores in well-served indications are artefacts, not opportunities. This warning is rendered directly on the Explorer, not just recorded here.

### Coverage still skews crowded
The 53 pulled are weighted toward oncology, haematology and major neuro — the densest end — so most rows read Crowded. A first Open row has now appeared (tardive dyskinesia, 5 active programs) plus several Moderate ones (axial spondyloarthritis, postpartum depression, Friedreich's ataxia, NMOSD, SMA, Huntington's, narcolepsy, psoriatic arthritis, DMD). This is still a sampling artefact more than a finding about the world: the ultra-orphan slice (`prevalence=Rare&sort=pipelineActivity&dir=asc`) is where the deepest whitespace should sit, and it is almost entirely in the unpulled 101.

---

## 5. Data-quality traps found in entity resolution

Convoke's resolver returns a confident match even when it is the wrong granularity. Two failure modes hit real rows:

1. **Silent narrowing.** `"Colon Cancer"` resolved at confidence 1.0 to a node with **3 programs**. The intended node, Colorectal Cancer, has **623**. A 200× error that looked like a clean match. Every resolution was hand-checked against the returned `entity_resolution` block for this reason.
2. **No setting-specific node.** Adjuvant/neoadjuvant rows have no separate node, so *Adjuvant melanoma* inherits all-melanoma crowding (364). Six rows are affected and tagged **`match:"broad"`**, rendered as a `broad` chip in the Explorer and a warning on the indication page. Crowding is **overstated** for those settings — an adjuvant field is usually far emptier than its metastatic parent.

Also note `mfs` (non-metastatic CRPC) and `mcrpc` both resolve to the same mCRPC node, so they share a count. `mfs` is tagged broad.


---

## 7. Prevalence layer (added after the first build)

### Why PRE could be reconstructed but EFF/SAF/CON cannot

Re-reading Convoke's methodology closely surfaces a distinction that matters. The six dimensions are not the same kind of thing:

- **PIP** — *"number of active clinical-stage development programs, weighted by stage, mapped continuously across the dataset"*
- **PRE** — *"disease prevalence per 100,000, continuously mapped across the dataset from lowest (0) to highest (7)"*
- **EFF / SAF / CON / BUR** — LLM-scored judgements against a written rubric

PIP and PRE are **deterministic transforms of objective inputs**. Given the input, the score is reproducible. EFF, SAF and CON are model judgements about residual burden, toxicity and logistical load — there is no external input to recompute them from, so they remain genuinely unobtainable without the export.

Both reconstructible dimensions are now live. Build runs on **65% of the formula** (PIP 0.30 + PRE 0.15 + ease 0.20 of a 1.00 total), up from 50%.

### Provenance warning — read before using the prevalence figures

The prevalence numbers are **first-pass estimates from the public epidemiology literature**, assembled for this build. They are:

- **not Convoke values** — Convoke's PRE is computed across its own 2,443-disease set, so absolute PRE numbers will differ even where prevalence agrees
- **not individually citation-hardened** — same maturity bar as the ~150 first-pass indications already in the atlas
- **US / Western point prevalence per 100,000, all ages**, unless the atlas row is a subset

Only PH1 was spot-checked against sources (NORD, Alnylam: 1–3 per million, fewer than 1,000 US patients). Everything else needs a hardening pass before it carries weight in a decision.

**Subset rows will not match whole-disease sources.** Where the atlas row is narrower than the disease — adjuvant/neoadjuvant settings, SOD1-ALS, stage-2 T1D — the figure targets the subset deliberately. `als` is recorded at 0.4 per 100,000 (SOD1 ~2% of ALS), not the ~5 per 100,000 for ALS overall.

### What was built

- **`EPI`** — prevalence per 100,000 plus a genetic flag for all **154 scoreable indications** (100% coverage, vs 53/154 for pipeline).
- **`preScore`** — log mapping across five orders of magnitude (0.25 to 48,000 per 100,000). Linear would collapse every rare disease to zero.
- **`BANDS`** — Ultra-orphan / Rare / Uncommon / Common / Widespread, mirroring the prevalence filter on Convoke's own table (thresholds 1 / 50 / 500 / 5,000 per 100,000).
- **`rdepEligible`** — genetic AND under 1,000 US patients, per the FDA Rare Disease Evidence Principles.
- **Strategy presets** — Balanced (spec default) and Rare-disease fund (PRE weight 0.15 → 0.05, +10 RDEP bonus), per the spec's tuning note. Toggle on the Explorer.

### Where it surfaces

- **Explorer** — four new columns (Prevalence /100k, US patients, PRE /7, Band), a prevalence-band filter mirroring your `prevalence=Rare` URL, and a strategy toggle.
- **Explorer shows the scored rows only** — the 53 with a pipeline count. Un-pulled indications are omitted rather than rendered as blank rows; the coverage meter above the table still reports how many of the 154 are covered, so the gap is disclosed without cluttering the ranking. (Earlier builds listed all 154 with a `pending` marker; that was removed in favour of a clean table once coverage grew.)
- **Indication pages** — an Epidemiology & scale panel: prevalence, US patient count, PRE, band, genetic status, and an RDEP callout where eligible.
- **Atlas drawers** — prevalence, US patients, PRE and band added to the whitespace line.
- **Build boxes** — now report *"computed from 65% of the formula, missing EFF, SAF/CON"* rather than a vague provisional tag.

### The ultra-orphan tier is the real finding

Nine indications land in Ultra-orphan (under 1 per 100,000): ALS-SOD1, C3 glomerulopathy, RPE65 retinal dystrophy, beta-thalassemia, TTP, atypical HUS, hATTR polyneuropathy, primary hyperoxaluria type 1, cystinosis. **Only one — ALS-SOD1 — has a Convoke pipeline pull.** PH1 is the sole RDEP-eligible row at roughly 838 US patients.

This is the slice your URL pointed at, and it is almost entirely un-pulled. The prevalence half is now in place; the pipeline half for these nine is the single highest-value pull once source access is restored.


---

## 8. Next steps, in order

1. **Restore access to the program-count source**, then pull the remaining 101. Start with the nine Ultra-orphan rows (only ALS-SOD1 is covered), then `raremetab` (21), `heme` (10) and `nephrology` (7).
2. **Request the Unmet Needs export** from `contact@convoke.bio` (CSV: disease, BUR, EFF, PRE, SAF, CON, PIP, composite, rank, and ideally `prevalence_per_100k` + `active_program_count`). Only **EFF, SAF and CON** are still genuinely needed — PIP and PRE are reconstructed. Dropping `eff/saf/con` into the `CONVOKE` entries takes Build from 65% to 100% of the formula automatically, no code change. The published `prevalence_per_100k` would also let you replace the first-pass epidemiology with Convoke's own figures.
3. **Load `DISEASES`** from the same export for the ~2,300 non-Atlas diseases, lighting up the create-the-endpoint quadrant.
4. **Citation-harden the prevalence figures.** 154 first-pass estimates are in; only PH1 is spot-checked. Orphanet, GARD and NORD cover the rare tail well. ~~Rare-disease strategy variant~~ — built, as a preset toggle on the Explorer.
5. **Live sponsor lists.** The Program Tracker already returns organizations and modalities per program — this makes the "who to scout" sections real company lists instead of generic prompts. It costs one richer call per indication.

---

*Analytical tooling, not investment advice. BUILD is a prioritisation heuristic, not a recommendation.*
