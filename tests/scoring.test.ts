import { describe, it, expect } from "vitest";
import { IND, CONVOKE, PIP_MAX } from "../lib/data";
import { buildOf, pipScore, preScore, crowdLabel, convokeOf } from "../lib/scoring";

describe("data integrity", () => {
  it("carries the verified program counts", () => {
    expect(CONVOKE["cml"].programs).toBe(41);
    expect(CONVOKE["ra"].programs).toBe(154);
    expect(CONVOKE["td"].programs).toBe(5);
  });
  it("covers 53 of 154 scoreable indications", () => {
    expect(Object.keys(CONVOKE).length).toBe(53);
  });
});

describe("scoring engine", () => {
  it("maps whitespace inversely to program count (fewer programs → more whitespace)", () => {
    expect(pipScore(5)).toBeGreaterThan(pipScore(PIP_MAX));
  });
  it("applies absolute crowding thresholds on the PIP score", () => {
    expect(crowdLabel(6)).toBe("Open");
    expect(crowdLabel(3.5)).toBe("Moderate");
    expect(crowdLabel(1)).toBe("Crowded");
  });
  it("prevalence score is monotonic in prevalence", () => {
    expect(preScore(10000)).toBeGreaterThan(preScore(1));
  });
  it("buildOf returns a coverage-aware score for a scored indication", () => {
    const cml = IND.find((c) => c.id === "cml")!;
    const bs = buildOf(cml);
    expect(bs).toBeTruthy();
    expect(bs.programs).toBe(41);
    expect(bs.score).toBeGreaterThan(0);
    expect(bs.coverage).toBeGreaterThan(0);
    expect(bs.coverage).toBeLessThanOrEqual(100);
  });
  it("returns null build for an un-pulled indication", () => {
    const unpulled = IND.find((c) => !convokeOf(c) && !c.id.startsWith("ctdna"))!;
    expect(buildOf(unpulled)).toBeFalsy();
  });
});
