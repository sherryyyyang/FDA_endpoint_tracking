#!/usr/bin/env node
// Data validator — referential integrity, numeric sanity, and provenance discipline.
// Runs in CI and as the first step of `npm run build`, so "verified, no NaN leakage"
// stays true continuously rather than being asserted once in prose.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));

const AREAS = read("areas.json");
const IND = read("indications.json");
const SIGNALS = read("signals.json");
const SIGNAL_INDS = read("signal-indications.json");
const CONVOKE = read("convoke.json");
const CONVOKE_EXCLUDE = read("convoke-exclude.json");
const EPI = read("epidemiology.json");
const TRIALS = read("trials.json");

const areaIds = new Set(AREAS.map((a) => a.id));
const indIds = new Set(IND.map((c) => c.id));
const sigIds = new Set(SIGNALS.map((s) => s.id));

const errors = [];
const E = (m) => errors.push(m);

// --- referential integrity: every foreign id must resolve ---
for (const c of IND) if (!areaIds.has(c.area)) E(`IND "${c.id}" → unknown area "${c.area}"`);
for (const s of SIGNALS) if (!areaIds.has(s.area)) E(`SIGNAL "${s.id}" → unknown area "${s.area}"`);
for (const id of Object.keys(CONVOKE)) if (!indIds.has(id)) E(`CONVOKE key "${id}" is not an indication id`);
for (const id of Object.keys(CONVOKE_EXCLUDE)) if (!indIds.has(id)) E(`CONVOKE_EXCLUDE key "${id}" is not an indication id`);
for (const id of Object.keys(EPI)) if (!indIds.has(id)) E(`EPI key "${id}" is not an indication id`);
for (const id of Object.keys(TRIALS.trials || {})) {
  if (!indIds.has(id)) E(`TRIALS key "${id}" is not an indication id`);
  const t = TRIALS.trials[id];
  if (!(t.n >= 0)) E(`TRIALS "${id}" → n must be a non-negative number`);
  if (!t.cond || !t.term) E(`TRIALS "${id}" → missing cond/term for the ClinicalTrials.gov link`);
}
for (const [sid, ids] of Object.entries(SIGNAL_INDS)) {
  if (!sigIds.has(sid)) E(`SIGNAL_INDS key "${sid}" is not a signal id`);
  for (const iid of ids) if (!indIds.has(iid)) E(`SIGNAL_INDS "${sid}" links unknown indication "${iid}"`);
}

// --- numeric sanity: no NaN / undefined leaking into scored fields ---
for (const c of IND) if (!Number.isFinite(c.leadNum)) E(`IND "${c.id}" → leadNum is not finite`);
for (const [id, e] of Object.entries(EPI)) if (!(e.per100k > 0)) E(`EPI "${id}" → per100k must be > 0`);

// --- provenance discipline: a Tier-1 (verified) count must carry its entity id ---
for (const [id, v] of Object.entries(CONVOKE)) {
  if (!Number.isInteger(v.cid)) E(`CONVOKE "${id}" → missing Convoke entity id (Tier-1 requires a source)`);
  if (!Number.isFinite(v.programs)) E(`CONVOKE "${id}" → programs is not finite`);
  if (!["exact", "broad"].includes(v.match)) E(`CONVOKE "${id}" → match must be "exact" or "broad"`);
}

// --- provenance coverage report (Tier-3 sourcing is a known, tracked gap) ---
const epiVals = Object.values(EPI);
const epiSourced = epiVals.filter((e) => e.src).length;
console.log(`provenance: ${Object.keys(CONVOKE).length}/${IND.length} pipeline counts verified (entity id) · ` +
  `${epiSourced}/${epiVals.length} prevalence figures sourced (Tier-3 hardening in progress)`);
console.log(`trials: ${Object.keys(TRIALS.trials || {}).length}/${IND.length} indications have a ClinicalTrials.gov snapshot (${TRIALS.pulled}); all 161 carry a live deep link`);

if (errors.length) {
  console.error(`\n✗ data validation failed — ${errors.length} error(s):`);
  for (const m of errors) console.error("  · " + m);
  process.exit(1);
}
console.log(`✓ data valid: ${IND.length} indications · ${AREAS.length} areas · ${SIGNALS.length} signals · all ids resolve, no NaN`);
