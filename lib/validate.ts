// Typed data validator — the same invariants as scripts/validate_data.mjs, importable
// by the test suite. Returns an empty array when the datasets are clean.
import { AREAS, IND, SIGNALS, SIGNAL_INDS, CONVOKE, CONVOKE_EXCLUDE, EPI } from "./data";

export function validate(): string[] {
  const errors: string[] = [];
  const areaIds = new Set(AREAS.map((a) => a.id));
  const indIds = new Set(IND.map((c) => c.id));
  const sigIds = new Set(SIGNALS.map((s) => s.id));

  // referential integrity
  for (const c of IND) if (!areaIds.has(c.area)) errors.push(`IND "${c.id}" → unknown area "${c.area}"`);
  for (const s of SIGNALS) if (!areaIds.has(s.area)) errors.push(`SIGNAL "${s.id}" → unknown area "${s.area}"`);
  for (const id of Object.keys(CONVOKE)) if (!indIds.has(id)) errors.push(`CONVOKE "${id}" is not an indication id`);
  for (const id of Object.keys(CONVOKE_EXCLUDE)) if (!indIds.has(id)) errors.push(`CONVOKE_EXCLUDE "${id}" is not an indication id`);
  for (const id of Object.keys(EPI)) if (!indIds.has(id)) errors.push(`EPI "${id}" is not an indication id`);
  for (const [sid, ids] of Object.entries(SIGNAL_INDS)) {
    if (!sigIds.has(sid)) errors.push(`SIGNAL_INDS "${sid}" is not a signal id`);
    for (const iid of ids) if (!indIds.has(iid)) errors.push(`SIGNAL_INDS "${sid}" → unknown indication "${iid}"`);
  }

  // numeric sanity
  for (const c of IND) if (!Number.isFinite(c.leadNum)) errors.push(`IND "${c.id}" leadNum not finite`);
  for (const [id, e] of Object.entries(EPI)) if (!(e.per100k > 0)) errors.push(`EPI "${id}" per100k must be > 0`);

  // provenance discipline: a verified count must carry its entity id
  for (const [id, v] of Object.entries(CONVOKE)) {
    if (!Number.isInteger(v.cid)) errors.push(`CONVOKE "${id}" missing Convoke entity id`);
    if (!Number.isFinite(v.programs)) errors.push(`CONVOKE "${id}" programs not finite`);
    if (!["exact", "broad"].includes(v.match)) errors.push(`CONVOKE "${id}" match must be exact|broad`);
  }
  return errors;
}
