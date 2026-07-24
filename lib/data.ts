// Datasets + derived constants. The nine JSON files under /data are the single
// source of truth for content; every surface reads from here.
import type { Area, Indication, Signal, ConvokeEntry, EpiEntry, ConvokeMeta, TrialsEntry } from "./types";
import areas from "../data/areas.json";
import indications from "../data/indications.json";
import signals from "../data/signals.json";
import signalInds from "../data/signal-indications.json";
import convoke from "../data/convoke.json";
import convokeExclude from "../data/convoke-exclude.json";
import convokeMeta from "../data/convoke-meta.json";
import epidemiology from "../data/epidemiology.json";
import trials from "../data/trials.json";

export const AREAS = areas as unknown as Area[];
export const IND = indications as unknown as Indication[];
export const SIGNALS = signals as unknown as Signal[];
export const SIGNAL_INDS = signalInds as unknown as Record<string, string[]>;
export const CONVOKE = convoke as unknown as Record<string, ConvokeEntry>;
export const CONVOKE_EXCLUDE = convokeExclude as unknown as Record<string, string>;
export const CONVOKE_META = convokeMeta as unknown as ConvokeMeta;
export const EPI = epidemiology as unknown as Record<string, EpiEntry>;
export const TRIALS = (trials as any).trials as Record<string, TrialsEntry>;
export const TRIALS_PULLED = (trials as any).pulled as string;
export const DISEASES: any[] = [];

// ---- timeline scale + date formatting ----
export const X0 = 1996, X1 = 2028;
export const pct = (y: number) => ((y - X0) / (X1 - X0)) * 100;
export const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fy = (y: number) => {
  const w = Math.floor(y), m = Math.round((y - w) * 12);
  return m > 0 ? `${MO[Math.min(m - 1, 11)]} ${w}` : `${w}`;
};

// ---- defaults + constants ----
export const DEFCITE = [
  { t: "FDA surrogate endpoint resources", u: "https://www.fda.gov/drugs/development-resources/surrogate-endpoint-resources-drug-and-biologic-development" },
  { t: "FDA guidance documents", u: "https://www.fda.gov/regulatory-information/search-fda-guidance-documents" },
];
export const DEFSCOUT = ["Developers with pivotal-stage programs in this indication", "Relevant biomarker / diagnostic vendors and CROs"];
export const US_POP = 335e6;
export const STAGE_NAMES = ["", "Consortium / data aggregation", "Evidence published", "FDA engagement (workshop / draft guidance)", "FDA action — landed"];

// Rarity bands mirror the Convoke Unmet Needs prevalence filter.
export const BANDS: [string, number, number][] = [
  ["Ultra-orphan", 0, 1], ["Rare", 1, 50], ["Uncommon", 50, 500], ["Common", 500, 5000], ["Widespread", 5000, Infinity],
];

// ---- derived from the datasets (log-mapping anchors + coverage flags) ----
export const PRE_MIN = Math.min(...Object.values(EPI).map((e) => e.per100k));
export const PRE_MAX = Math.max(...Object.values(EPI).map((e) => e.per100k));
export const PIP_MAX = Math.max(100, ...Object.values(CONVOKE).map((v) => v.programs || 0));
/** Are the LLM-scored unmet-need dimensions loaded? Drives full vs provisional BUILD. */
export const UNMET_LOADED = Object.values(CONVOKE).some((v) => v && v.eff != null);
