# Endpoint Evolution Atlas

**A search tool for finding drug-development asset opportunities — by tracking where the FDA is changing the rules of the trial.** When the FDA changes *what a sponsor must prove, in whom, and for how long*, it rewrites the cost, size, and duration of every pivotal trial in that indication — and the research consortium whose evidence forces the change is usually visible **1–5 years before the regulator acts**. I built this so anyone can search that landscape: pick a disease or endpoint, see how the trial is shifting, and rank where an *easing* endpoint meets an *empty* competitive field — the space where a new program is cheapest to build.

![Endpoint Evolution Atlas — the Atlas landing page](docs/assets/hero.png)

> Analytical prioritisation tooling, **not investment advice**. The opportunity score is a heuristic, not a recommendation. The dataset mixes verified, reconstructed, and estimated figures — each is labelled in the UI, enforced by a data validator in CI, and estimates should be sourced before anyone relies on a ranking.

## What it does

Search **161 indications across 15 therapeutic areas** for a shifting primary endpoint, then follow the question chain to a ranked list of buildable opportunities:

- **Search anything** — a disease, an endpoint (`EASI-75`, `MRD`, `ctDNA`), or a therapeutic area — and see the old→new endpoint shift, who signalled it, and when the FDA acted. **Every search is a shareable link** — the query, filters, and sort live in the URL, so any view can be bookmarked or sent to a colleague.
- **Rank by opportunity** — the Whitespace Explorer scores every indication on *buildability*: an easing endpoint that collapses trial size/duration, meeting a competitive field with few active programs.
- **See it against real trials** — every indication links straight to the live ClinicalTrials.gov list filtered to its new endpoint, and a batch carries a dated snapshot of pivotal-stage trial activity pulled from the ClinicalTrials.gov API.
- **Get ahead of the move** — the Signal Tracker stages 15 live consortium efforts by how close they are to an FDA action, so you can see a shift *before* it is priced in.

## Stack

- **TypeScript + Vite**, no UI framework — vanilla DOM rendering, hash routing, and inline SVG. The app ships as **~40 KB gzipped with zero runtime dependencies** (no web fonts, no CDN); the on-theme hero is a self-hosted vector, not a stock image.
- **Data split from render.** The datasets live as JSON under [`data/`](data/) and are the single source of truth; the UI (`app/`) and the domain logic (`lib/`) import them. Add one datum and every surface recomputes.
- **Discipline enforced by code, not prose.** A data validator (referential integrity, no-NaN, provenance) gates the build and runs in CI; a write-guard hook blocks hand-edits to pipeline-generated data; untrusted citation text is HTML-escaped and link schemes allowlisted.

## Run it locally

```bash
git clone https://github.com/<you>/FDA_endpoint_tracking.git
cd FDA_endpoint_tracking
npm install
npm run dev            # http://localhost:5173
```

No sign-up, no API key, no backend — clone and open. Then walk the four surfaces, each answering the previous one's *"so what?"*:

1. **Land on the Atlas.** Search a disease or endpoint, or pick a therapeutic area. Each lane shows the shift (old → new endpoint), the consortium, the FDA action and date, and the **lead time** between them.
2. **Open an indication.** Click any lane for the full evidence chain — the shift, the consortium signal, the regulatory path, caveats, sources, who to scout, a trial-burden estimate, and an epidemiology-and-scale panel.
3. **Rank the field.** Jump to the **Whitespace Explorer** to sort every scored indication by build opportunity, filter by rarity band, and toggle a Balanced vs. Rare-disease-fund strategy.
4. **Look ahead.** The **Signal Tracker** stages 15 forward signals 1→4 by nearness to an FDA action — stage 1–2 is the alpha zone.

Other scripts:

```bash
npm run build            # validate data → typecheck → bundle to dist/
npm run validate         # referential integrity + no-NaN + provenance report
npm test                 # scoring, render smoke (jsdom), and data-integrity suites
npm run research:status  # per-layer research coverage + citation-hardening queue
```

## The opportunity score — the differentiator

![Whitespace Explorer — every indication ranked by build opportunity](docs/assets/whitespace.png)

Most market-landscape tools rank what is *crowded today*. The Atlas ranks **buildability**: the intersection of (a) an **easing endpoint** that collapses trial size and duration, (b) an **empty competitive field**, and (c) a **population where a rare-disease regulatory path applies**. Three trust invariants are enforced in code:

- **The score reports its own coverage and degrades honestly.** With an input missing, `buildScore` renormalises over the available terms and returns a `coverage` percentage plus the missing dimensions — it currently runs on **65% of the formula** and says so, on every score.
- **Scores map on a log scale.** Counts span 8→1,028 and prevalence 0.25→48,000 per 100k; a linear map would crush the rare tail — where the whitespace thesis lives — into one bucket.
- **Crowding thresholds are absolute, never rebased to the sample.**

The blind spot is surfaced, not hidden: with the heaviest term (unmet need, 25%) not yet loaded, a nearly-solved disease can float to the top — so the warning renders **on the Explorer**, next to the misleading rank.

## Live clinical-trial linking

![Indication deep-dive with live ClinicalTrials.gov activity](docs/assets/trials.png)

Each indication's deep-dive answers *"is anyone actually running this?"* Every one of the 161 carries a **live deep link** to the current recruiting ClinicalTrials.gov list, filtered to its new endpoint — always fresh, no runtime dependency. A batch also carries a **dated snapshot** ([`data/trials.json`](data/trials.json)) pulled from the ClinicalTrials.gov API v2: the count of pivotal (Phase 3) trials recruiting in the condition — a competitive-density read that complements the Convoke program count — plus example trials with sponsor, phase, and enrolment. Snapshot counts are labelled with their pull date; the link is the always-current source of truth.

## Architecture

| Path | Role |
|------|------|
| `app/main.ts` | entry — loads styles, boots the router |
| `app/router.ts` | hash router (route + repaint) |
| `app/components.ts` | renderers, formatters, `esc` / `htmlEscape` / `safeHref` |
| `app/views/atlas.ts` | search, filter, sort, the accordion timeline |
| `app/views/indication.ts` | the per-disease evidence chain |
| `app/views/whitespace.ts` | the buildability ranking table |
| `app/views/tracker.ts` | the forward-signal tracker |
| `app/styles/globals.css` + `hero.svg` | design tokens, layout, the vector hero |
| `lib/data.ts` | loads the JSON datasets + derived constants |
| `lib/scoring.ts` | `pipScore` · `preScore` · `buildScore` · `crowdLabel` … |
| `lib/validate.ts` · `lib/types.ts` | invariants (mirrored in CI) · shared interfaces |
| `data/*.json` | the datasets — single source of truth (endpoints, convoke, epi, signals, **trials**) |
| `scripts/pull_convoke.py` | Convoke pipeline (program counts) |
| `scripts/validate_data.mjs` | CI data gate |
| `scripts/research_status.mjs` | research-coverage report |
| `.claude/hooks/` · `.github/workflows/` | write-guard · build + deploy to Pages |

Change a datum in `data/*.json` and every surface recomputes; change a threshold in `lib/scoring.ts` and it applies everywhere.

## Data integrity — enforced, not asserted

- **Validator** (`npm run validate`, and the first step of `npm run build`): every `area`/`signal`/`convoke`/`epi`/`signal-indication` id must resolve, no NaN may leak into a scored field, and every verified pipeline count must carry its Convoke entity id (Tier-1 provenance). It also reports how much of the Tier-3 prevalence layer is sourced.
- **CI** ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) runs the validator, typecheck, tests, and build on every push — so "verified, no NaN leakage" stays true continuously.
- **Write-guard hook** ([`.claude/hooks/guard_data_writes.py`](.claude/hooks/guard_data_writes.py)) blocks hand-edits to `data/convoke.json` and the crosswalk; counts change only through `scripts/pull_convoke.py`, keeping them tied to their `entity_resolution` provenance.
- **Untrusted input is sanitised.** Because the repo invites forks/PRs with new data, citation text is HTML-escaped and link `href`s are scheme-allowlisted (`http/https/mailto`) — a `javascript:` URL can't become click-to-execute.

## Data provenance — three trust levels

1. **Tier 1 — verified.** Active clinical-stage program counts from the Convoke Program Tracker (53 of 154 scoreable indications), each with a recorded entity id, hand-checked against the resolver.
2. **Tier 2 — reconstructed by rule.** PIP and PRE scores, log-mapped from Tier-1 counts and Tier-3 prevalence using Convoke's stated methodology.
3. **Tier 3 — estimated.** Prevalence for all 154 indications, from general epidemiology literature, **not yet citation-hardened** (tracked by the validator's provenance report).

> **Why some figures are estimated.** Inputs that could not be retrieved from their authoritative source — the Unmet Needs table is not exposed over the API, and a full pipeline pull was credit-limited at 53/154 — are filled with **clearly labelled estimates**, flagged in the UI and never presented as verified. Full breakdown in [`docs/CONVOKE-STATUS.md`](docs/CONVOKE-STATUS.md).

## Deploy to GitHub Pages

CI builds and deploys automatically. In **Settings → Pages**, set **Source: GitHub Actions**, then push to `main` — [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) validates, builds, and publishes `dist/`. The site is hash-routed, so it needs no server rewrites.

## How it was built

I built this end-to-end with Claude, and the process is documented as reproducibly as the code:

- **[`docs/BUILD-STORY.md`](docs/BUILD-STORY.md)** — the full narrative: framing the question, structuring the data, building the scoring engine, distilling the insights, and the refactor from a single file to this modular tree.
- **[`docs/RESEARCH-METHOD.md`](docs/RESEARCH-METHOD.md)** — how the 161-indication endpoint dataset was researched with Claude: the directive, the record contract each search fills, provenance grading with honest per-layer coverage, and a re-run recipe. `npm run research:status` reports coverage and lists the citation-hardening queue.

Together they cover both halves of the pipeline: the **tool-call** data (Convoke counts, via [`scripts/pull_convoke.py`](scripts/pull_convoke.py)) and the **research-sweep** data (endpoint shifts) — each with a defined input, a defined output shape, and a CI gate that refuses malformed data.

## Contributing

Fork and re-point it: replace the JSON in `data/`, keep `lib/` and `app/`. New indications, corrected prevalence (with a `src`), or additional signals are welcome — the validator will tell you if an id doesn't resolve.

## License

MIT — see [`LICENSE`](LICENSE).
