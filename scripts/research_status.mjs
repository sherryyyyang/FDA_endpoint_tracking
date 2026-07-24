#!/usr/bin/env node
// Research-coverage reporter for the endpoint dataset (data/indications.json).
//
// The Convoke pipeline has pull_convoke.py --pending to show what still needs a
// pull. This is the endpoint-research analogue: it reports per-layer provenance
// coverage and lists the indications still on the generic DEFCITE fallback (i.e.
// not yet citation-hardened), so "hardening in progress" is a countable queue
// rather than a prose promise. Read-only — it never writes data.
//
// Usage:
//   node scripts/research_status.mjs            coverage summary across layers
//   node scripts/research_status.mjs --pending  list rows still needing a citation
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));

const IND = read("indications.json");
const AREAS = read("areas.json");
const CONVOKE = read("convoke.json");
const EPI = read("epidemiology.json");

const areaName = (id) => (AREAS.find((a) => a.id === id) || {}).name || id;
const hasCite = (c) => Array.isArray(c.cites) && c.cites.length > 0;

const n = IND.length;
const withConsortium = IND.filter((c) => c.consortium && c.consortium.name).length;
const withFda = IND.filter((c) => c.fda && Number.isFinite(c.fda.year)).length;
const withLead = IND.filter((c) => Number.isFinite(c.leadNum)).length;
const cited = IND.filter(hasCite);
const pending = IND.filter((c) => !hasCite(c));
const epiSourced = Object.values(EPI).filter((e) => e.src).length;
const pct = (k, d) => `${k}/${d} (${Math.round((k / d) * 100)}%)`;

if (process.argv.includes("--pending")) {
  console.log(`${pending.length} of ${n} indications still on the DEFCITE fallback (need a row-specific citation):\n`);
  const byArea = {};
  for (const c of pending) (byArea[c.area] ||= []).push(c);
  for (const area of AREAS.map((a) => a.id)) {
    const rows = byArea[area];
    if (!rows || !rows.length) continue;
    console.log(`  ${areaName(area)} (${rows.length})`);
    for (const c of rows) console.log(`    ${c.id.padEnd(18)} ${c.name}  —  ${c.old} → ${c.neu}`);
  }
  process.exit(0);
}

console.log("Endpoint dataset — research coverage by provenance layer\n");
console.log(`  indications                       ${n} rows · ${AREAS.length} therapeutic areas`);
console.log(`  regulatory spine (consortium)     ${pct(withConsortium, n)}`);
console.log(`  regulatory spine (FDA action)     ${pct(withFda, n)}`);
console.log(`  lead time (leadNum finite)        ${pct(withLead, n)}`);
console.log(`  row-specific citations (cites[])  ${pct(cited.length, n)}   ← hardening queue`);
console.log(`  pipeline counts (convoke.json)    ${pct(Object.keys(CONVOKE).length, n)}   Tier-1 verified`);
console.log(`  prevalence sourced (epi .src)     ${pct(epiSourced, Object.keys(EPI).length)}   Tier-3`);
console.log(`\nThe ${pending.length} rows without a citation render the generic FDA fallback (DEFCITE).`);
console.log(`Run with --pending to list them. See docs/RESEARCH-METHOD.md §6.`);
