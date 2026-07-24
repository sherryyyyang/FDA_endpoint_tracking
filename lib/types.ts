// Domain types for the Endpoint Evolution Atlas.
// Datasets carry an index signature because rows include optional, view-specific fields.

export interface Citation { t: string; u: string; }
export interface Consortium { name: string; year: number; artifact?: string; }
export interface FdaAction { instrument: string; label: string; year: number; }
export interface Landmark { label: string; year: number; before?: boolean; }
export interface Burden { cost: number; time: number; size: number; dir: "ease" | "tighten"; }

export interface Indication {
  id: string;
  area: string;
  name: string;
  old: string;
  neu: string;
  etype: string;
  consortium: Consortium;
  fda: FdaAction;
  later?: Landmark;
  lead: string;
  leadNum: number;
  burden: Burden;
  why: string;
  note?: string;
  scout?: string[];
  cites?: Citation[];
  [k: string]: any;
}

export interface Area { id: string; name: string; blurb: string; [k: string]: any; }
export interface Signal { id: string; title: string; area: string; stage: number; [k: string]: any; }

/** One verified Convoke Program Tracker row. LLM-scored dims stay null until exported. */
export interface ConvokeEntry {
  cname: string;
  cid: number;
  programs: number;
  match: "exact" | "broad" | string;
  late: number | null;
  eff: number | null;
  pre: number | null;
  saf: number | null;
  con: number | null;
  composite: number | null;
  rank: number | null;
  /** optional human-readable provenance note (entity id is the primary source) */
  src?: string;
}

export interface EpiEntry { per100k: number; genetic: boolean; /** optional provenance for the Tier-3 estimate */ src?: string; }

export interface TrialExample { nct: string; t: string; sp: string; ph: string; enr?: number; }
/** One ClinicalTrials.gov snapshot for an indication (pulled via API v2). */
export interface TrialsEntry {
  cond: string;        // ClinicalTrials.gov condition query
  term: string;        // endpoint term for the live deep link
  phase: string;       // phase filter used for the count
  phaseLabel: string;  // human label, e.g. "Phase 3"
  n: number;           // recruiting trial count at that phase
  examples: TrialExample[];
}
export interface ConvokeMeta { pulled: string; source: string; method: string; unmetSource: string; }

/** Result of the buildability computation for one indication. */
export interface BuildScore {
  score: number;
  coverage: number;
  partial: boolean;
  missing: string[];
  programs: number;
  [k: string]: any;
}
