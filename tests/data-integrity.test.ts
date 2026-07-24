import { describe, it, expect } from "vitest";
import { AREAS, IND, SIGNALS, SIGNAL_INDS, CONVOKE, CONVOKE_EXCLUDE, EPI } from "../lib/data";
import { validate } from "../lib/validate";

describe("shared validator", () => {
  it("reports no errors", () => expect(validate()).toEqual([]));
});

const areaIds = new Set(AREAS.map((a) => a.id));
const indIds = new Set(IND.map((c) => c.id));
const sigIds = new Set(SIGNALS.map((s) => s.id));

describe("referential integrity", () => {
  it("every indication area resolves", () => {
    for (const c of IND) expect(areaIds.has(c.area), `${c.id} → ${c.area}`).toBe(true);
  });
  it("every signal area resolves", () => {
    for (const s of SIGNALS) expect(areaIds.has(s.area), `${s.id} → ${s.area}`).toBe(true);
  });
  it("every CONVOKE / EXCLUDE / EPI key is an indication id", () => {
    for (const id of Object.keys(CONVOKE)) expect(indIds.has(id), id).toBe(true);
    for (const id of Object.keys(CONVOKE_EXCLUDE)) expect(indIds.has(id), id).toBe(true);
    for (const id of Object.keys(EPI)) expect(indIds.has(id), id).toBe(true);
  });
  it("SIGNAL_INDS keys are signals and values are indications", () => {
    for (const [sid, ids] of Object.entries(SIGNAL_INDS)) {
      expect(sigIds.has(sid), sid).toBe(true);
      for (const iid of ids) expect(indIds.has(iid), `${sid} → ${iid}`).toBe(true);
    }
  });
});

describe("numeric + provenance discipline", () => {
  it("no NaN leaks into scored numeric fields", () => {
    for (const c of IND) expect(Number.isFinite(c.leadNum), c.id).toBe(true);
    for (const [id, e] of Object.entries(EPI)) expect(e.per100k > 0, id).toBe(true);
  });
  it("every verified pipeline count carries a Convoke entity id", () => {
    for (const [id, v] of Object.entries(CONVOKE)) {
      expect(Number.isInteger(v.cid), `${id} cid`).toBe(true);
      expect(Number.isFinite(v.programs), `${id} programs`).toBe(true);
      expect(["exact", "broad"]).toContain(v.match);
    }
  });
});
