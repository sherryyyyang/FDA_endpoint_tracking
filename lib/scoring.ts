// Auto-split from the original single-file build; logic is verbatim.
import { BANDS, CONVOKE, EPI, IND, PIP_MAX, PRE_MAX, PRE_MIN, SIGNAL_INDS, US_POP } from "./data";

export function preScore(p){
  if(p==null)return null;
  return 7*(Math.log(p)-Math.log(PRE_MIN))/(Math.log(PRE_MAX)-Math.log(PRE_MIN));
}
// Bands mirror the Convoke Unmet Needs prevalence filter.
export function band(p){ if(p==null)return null; const b=BANDS.find(b=>p>=b[1]&&p<b[2]); return b?b[0]:"Widespread"; }
export function usPatients(p){ return p==null?null:Math.round(p/1e5*US_POP); }
// FDA Rare Disease Evidence Principles: ultra-rare GENETIC disease, <1,000 US patients.
export function rdepEligible(id){ const e=EPI[id]; return !!(e&&e.genetic&&usPatients(e.per100k)<1000); }
export function epiOf(c){
  const e=EPI[c.id]; if(!e)return null;
  return {per100k:e.per100k,genetic:e.genetic,pre:preScore(e.per100k),
          band:band(e.per100k),us:usPatients(e.per100k),rdep:rdepEligible(c.id)};
}
export function fmtP(p){ return p>=1000?Math.round(p).toLocaleString():p>=10?String(Math.round(p)):String(p); }
export function fmtUS(n){ return n>=1e6?(n/1e6).toFixed(1)+"M":n>=1e3?Math.round(n/1e3)+"k":String(n); }

/* ---------- scoring ---------- */
// Are the LLM-scored unmet-need dimensions loaded? Drives full vs provisional BUILD.
export const WEIGHTS={
  balanced:{pip:0.30, eff:0.25, ease:0.20, pre:0.15, safcon:0.10},
  rare:    {pip:0.30, eff:0.25, ease:0.20, pre:0.05, safcon:0.10}   // + RDEP bonus
};
export let STRATEGY="balanced";
export const W=WEIGHTS.balanced;

// Anchor for the continuous count->score mapping. Programs are heavily
// right-skewed (8 .. 1028), so map on a log scale, as a linear map would
// crush every rare disease into a single bucket.
export function pipScore(n){
  if(n==null)return null;
  if(n<=0)return 7;
  return 7*(1-Math.log(1+n)/Math.log(1+PIP_MAX));
}
export function crowdLabel(pip){
  if(pip==null)return null;
  if(pip>=5)return "Open";
  if(pip>=3)return "Moderate";
  return "Crowded";
}
// Endpoint easing translated to 0-1. Tightening returns a NEGATIVE value:
// clamped out of BUILD, but surfaced separately as a risk flag.
export function easeStrength(c){
  const bt=c.burden, m=Math.max(bt.cost,bt.time,bt.size)/5;
  return bt.dir==="ease"?m:-m;
}
export function convokeOf(c){return CONVOKE[c.id]||null;}

/* BUILD 0-100.
   Full formula (spec):  0.30*PIP + 0.25*EFF + 0.20*ease + 0.15*PRE + 0.10*(SAF+CON)/2
   With the unmet-need dimensions absent we compute a PROVISIONAL score over
   the two available terms (whitespace + endpoint easing), renormalised so the
   scale stays 0-100 and is not silently depressed by missing data.
   `partial:true` marks it in the UI as "W x E" rather than full BUILD. */
export function buildScore(c){
  const k=convokeOf(c);
  if(!k)return null;
  const pip=pipScore(k.programs);
  if(pip==null)return null;
  const e=epiOf(c);
  const pre=e?e.pre:(k.pre!=null?k.pre:null);
  const ease=Math.max(0,Math.min(1,easeStrength(c)));
  const w=WEIGHTS[STRATEGY];
  const haveEff=k.eff!=null, haveSafCon=k.saf!=null&&k.con!=null;
  let num=w.pip*(pip/7)+w.ease*ease, den=w.pip+w.ease;
  if(pre!=null){ num+=w.pre*(pre/7); den+=w.pre; }
  if(haveEff){ num+=w.eff*(k.eff/7); den+=w.eff; }
  if(haveSafCon){ num+=w.safcon*((k.saf+k.con)/14); den+=w.safcon; }
  let score=100*(num/den);
  const rdepBonus=(STRATEGY==="rare"&&e&&e.rdep)?10:0;
  score=Math.min(100,score+rdepBonus);
  const missing=[]; if(!haveEff)missing.push("EFF"); if(!haveSafCon)missing.push("SAF/CON");
  if(pre==null)missing.push("PRE");
  return {score:Math.round(score),pip,pre,ease,partial:missing.length>0,missing,
          programs:k.programs,crowd:crowdLabel(pip),match:k.match,cname:k.cname,
          tighten:c.burden.dir==="tighten",rdepBonus,epi:e,
          coverage:Math.round(den/(w.pip+w.ease+w.pre+w.eff+w.safcon)*100)};
}
export let _bsKey="balanced";
export function buildOf(c){ if(c._bs&&c._bsk===_bsKey)return c._bs; c._bs=buildScore(c); c._bsk=_bsKey; return c._bs; }
export function setStrategy(v){ STRATEGY=v; _bsKey=v; }

/* Signal tracker -> atlas indications, so tracker Space/Build can be derived
   from real program counts instead of the qualitative first-pass read.
   Empty array = cross-cutting / infrastructure signal with no single disease. */
export function signalBuild(s){
  const ids=SIGNAL_INDS[s.id];
  if(!ids||!ids.length)return null;
  const rows=ids.map(id=>IND.find(x=>x.id===id)).filter(Boolean).filter(c=>convokeOf(c));
  if(!rows.length)return null;
  const programs=rows.reduce((a,c)=>a+convokeOf(c).programs,0);
  const pip=pipScore(programs);
  const ease=rows.reduce((a,c)=>a+Math.max(0,Math.min(1,easeStrength(c))),0)/rows.length;
  const w=WEIGHTS[STRATEGY]; const wsum=w.pip+w.ease;
  const score=Math.round(100*((w.pip*(pip/7)+w.ease*ease)/wsum));
  return {programs,pip,score,crowd:crowdLabel(pip),n:rows.length,total:ids.length};
}
