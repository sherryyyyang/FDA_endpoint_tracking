// Auto-split from the original single-file build; logic is verbatim.
import { CONVOKE, CONVOKE_EXCLUDE, DEFCITE, DEFSCOUT, EPI, TRIALS, TRIALS_PULLED, fy, pct } from "../lib/data";
import { band, buildOf, convokeOf, epiOf, fmtP, fmtUS } from "../lib/scoring";
import { navlinks } from "./dom";

export function renderNav(active){navlinks.innerHTML=`<a href="#/atlas/oncology" class="${active==='atlas'?'on':''}">Atlas</a><a href="#/whitespace" class="${active==='whitespace'?'on':''}">Whitespace</a><a href="#/tracker" class="${active==='tracker'?'on':''}">Signal tracker</a>`;}
export function citesOf(c){return c.cites&&c.cites.length?c.cites:DEFCITE;}
export function scoutOf(c){return c.scout&&c.scout.length?c.scout:DEFSCOUT;}
export function bandHTML(c){
  const t=c.burden.dir==="tighten";
  const later=c.later?`<button class="node n-later" style="left:${pct(c.later.year)}%"><span class="tip">${c.later.label} · ${fy(c.later.year)}</span></button>`:"";
  return `<div class="track"><div class="baseline"></div>
    <div class="band ${t?'tighten':''}" style="left:${pct(c.consortium.year)}%;width:${Math.max(pct(c.fda.year)-pct(c.consortium.year),0.6)}%"></div>
    <div class="band-label ${t?'tighten':''}" style="left:${(pct(c.consortium.year)+pct(c.fda.year))/2}%">${c.lead} lead</div>
    ${later}
    <button class="node n-consortium" style="left:${pct(c.consortium.year)}%"><span class="tip">Consortium signal · ${fy(c.consortium.year)}</span></button>
    <button class="node n-fda" style="left:${pct(c.fda.year)}%"><span class="tip">FDA action · ${fy(c.fda.year)}</span></button></div>`;
}
export function barsHTML(v,dir){const cls=dir==="tighten"?"up":"on";return [1,2,3,4,5].map(n=>`<span class="bar ${n<=v?cls:''}"></span>`).join("");}

/* ---------- Convoke whitespace renderers ---------- */
export function crowdClass(l){return l==="Open"?"cw-open":l==="Moderate"?"cw-mod":"cw-crowd";}
export function buildClass(s){return s>=60?"bd-high":s>=40?"bd-mod":"bd-low";}
// compact line for the atlas drawer side-card
export function wsMini(c){
  const ex=CONVOKE_EXCLUDE[c.id];
  if(ex)return `Whitespace: <b>not disease-specific</b><br><span style="color:var(--faint)">${ex}</span>`;
  const bs=buildOf(c);
  if(!bs)return `Whitespace / competition: <b>not yet pulled</b><br><span style="color:var(--faint)">Convoke program count pending for this indication</span>`;
  const e=bs.epi;
  return `<b>${bs.programs}</b> active clinical-stage programs ·
    Whitespace <b>${bs.pip.toFixed(1)}/7</b> ·
    <span class="cwtag ${crowdClass(bs.crowd)}">${bs.crowd}</span><br>
    ${e?`<b>${fmtP(e.per100k)}</b>/100k &middot; ~<b>${fmtUS(e.us)}</b> US &middot; PRE <b>${e.pre.toFixed(1)}/7</b>
      <span class="bandtag bt-${e.band.split(" ")[0].toLowerCase().replace("-","")}">${e.band}</span>${e.rdep?' <span class="rdep">RDEP</span>':""}<br>`:""}
    <span style="color:var(--faint)">BUILD <b style="color:var(--muted)">${bs.score}</b>/100${bs.partial?` · ${bs.coverage}% of formula`:""}${bs.match==="broad"?" · broad match":""}</span>`;
}
// the 4th mini-metric on the lane rail
export function buildChip(c){
  const bs=buildOf(c);
  if(!bs)return "";
  return `<span class="b bchip ${buildClass(bs.score)}" title="${bs.partial?`Partial: ${bs.coverage}% of formula, missing ${bs.missing.join(', ')}`:'Full buildability score'} — ${bs.programs} active programs">
    BUILD <b>${bs.score}</b></span>`;
}
// epidemiology panel for the indication page
export function epiBox(c){
  if(CONVOKE_EXCLUDE[c.id])return "";
  const e=epiOf(c);
  if(!e)return `<div class="ws"><h3>Epidemiology</h3><p class="sub">No prevalence estimate recorded for ${c.name}. Add an <span class="mono">EPI</span> entry to populate PRE and the rarity band.</p></div>`;
  return `<div class="ws epi"><h3>Epidemiology &amp; scale</h3>
    <div class="wsnum"><span class="wsbig">${fmtP(e.per100k)}</span><span class="wscap">per 100,000 &middot; roughly <b>${fmtUS(e.us)}</b> people in the US</span></div>
    <div class="wsgrid">
      <div><span class="wsk">Prevalence (PRE)</span><span class="wsv">${e.pre.toFixed(1)}<span class="wsden">/7</span></span></div>
      <div><span class="wsk">Band</span><span class="wsv"><span class="bandtag bt-${e.band.split(" ")[0].toLowerCase().replace("-","")}">${e.band}</span></span></div>
      <div><span class="wsk">Genetic</span><span class="wsv">${e.genetic?"Yes":"No"}</span></div>
    </div>
    ${e.rdep?`<p class="sub" style="margin-top:12px"><span class="rdep">RDEP eligible</span> Ultra-rare and genetic with under 1,000 US patients — inside the FDA Rare Disease Evidence Principles envelope, where a single adequate well-controlled study plus confirmatory evidence can support approval. Carries a +10 bonus under the rare-disease strategy preset.</p>`:""}
    <p class="sub" style="margin-top:10px;color:var(--faint)">First-pass estimate from the public epidemiology literature — <b>not</b> a Convoke figure and not individually citation-hardened. PRE is reconstructed using Convoke's stated rule (prevalence per 100,000, log-mapped across the set).</p>
  </div>`;
}
// full box for the indication page
export function wsBox(c){
  const ex=CONVOKE_EXCLUDE[c.id];
  if(ex)return `<div class="ws"><h3>Whitespace &amp; competition</h3>
    <p class="sub">Excluded from buildability: <b>${ex.toLowerCase()}</b>. Crowding for a tissue-agnostic or cross-cutting row is not meaningful — score the individual tumour types or diseases it touches instead.</p></div>`;
  const bs=buildOf(c);
  if(!bs)return `<div class="ws"><h3>Whitespace &amp; competition</h3>
    <p class="sub">Convoke program count not yet pulled for ${c.name}. Run the Program Tracker query (<span class="mono">status=active, min_phase=phase_1</span>) and add an entry to <span class="mono">CONVOKE</span> to populate this.</p></div>`;
  const k=convokeOf(c);
  const late=k.late!=null?` <span style="color:var(--faint)">(${k.late} at Phase 3+)</span>`:"";
  return `<div class="ws"><h3>Whitespace &amp; competition</h3>
    <div class="wsnum"><span class="wsbig">${bs.programs}</span><span class="wscap">active clinical-stage programs${late}</span></div>
    <div class="wsgrid">
      <div><span class="wsk">Whitespace (PIP)</span><span class="wsv">${bs.pip.toFixed(1)}<span class="wsden">/7</span></span></div>
      <div><span class="wsk">Space</span><span class="wsv"><span class="cwtag ${crowdClass(bs.crowd)}">${bs.crowd}</span></span></div>
      <div><span class="wsk">Build</span><span class="wsv ${buildClass(bs.score)}">${bs.score}<span class="wsden">/100</span></span></div>
    </div>
    ${bs.partial?`<p class="sub" style="margin-top:10px;color:var(--faint)">Computed from <b>${bs.coverage}%</b> of the formula. Missing: <b>${bs.missing.join(", ")}</b> — pending the Convoke Unmet Needs export.</p>`:""}
    <p class="sub" style="margin-top:12px">Convoke node: <span class="mono">${k.cname}</span>${k.match==="broad"?' · <b style="color:var(--rust)">broad match</b> — the Convoke node is wider than this atlas row, so crowding is <b>overstated</b> for this specific setting.':""}</p>
    ${bs.tighten?'<p class="sub" style="color:var(--rust)"><b>Risk flag:</b> the endpoint tightened here. Easing contributes 0 to Build; harder trials favour well-capitalised incumbents over new entrants.</p>':""}

  </div>`;
}

/* ---------- ClinicalTrials.gov linking ----------
   Every indication gets a live deep link (works for all 161); the batch in
   data/trials.json also carries a dated snapshot count + example pivotal trials. */
export function ctQuery(c){
  const tr=TRIALS[c.id];
  const cond=tr?tr.cond:String(c.name).replace(/\s*\([^)]*\)/g,"").trim();
  const term=tr?tr.term:String(c.neu).split(/[\/(]/)[0].trim();
  return {cond,term};
}
export function ctLink(c){
  const {cond,term}=ctQuery(c);
  return "https://clinicaltrials.gov/search?cond="+encodeURIComponent(cond)+"&term="+encodeURIComponent(term)+"&aggFilters=status:rec";
}
// full panel for the indication page
export function trialsBox(c){
  const tr=TRIALS[c.id];
  const {cond,term}=ctQuery(c);
  const live=`<a class="fullpage" style="margin-top:14px" href="${safeHref(ctLink(c))}" target="_blank" rel="noopener">Live trials using ${htmlEscape(term)} on ClinicalTrials.gov →</a>`;
  if(!tr) return `<div class="ws trials"><h3>Clinical-trial activity</h3>
    <p class="sub">No snapshot pulled for ${htmlEscape(c.name)} yet — the link opens the current recruiting list for <b>${htmlEscape(cond)}</b>, filtered to trials mentioning the new endpoint.</p>
    ${live}</div>`;
  const ex=tr.examples.map(e=>`<li><a href="${safeHref("https://clinicaltrials.gov/study/"+e.nct)}" target="_blank" rel="noopener">${htmlEscape(e.t)}</a><span class="tmeta">${htmlEscape(e.sp)} · ${htmlEscape(e.ph)}${e.enr?` · n=${e.enr}`:""} · ${htmlEscape(e.nct)}</span></li>`).join("");
  const sponsors=[...new Set(tr.examples.map(e=>e.sp))];
  return `<div class="ws trials"><h3>Clinical-trial activity</h3>
    <div class="wsnum"><span class="wsbig">${tr.n}</span><span class="wscap">${tr.phaseLabel} trials recruiting now in <b>${htmlEscape(cond)}</b> — pivotal-stage competitive density</span></div>
    <p class="sub" style="margin:2px 0 10px"><b>Developing here:</b> ${sponsors.map(htmlEscape).join(" · ")}</p>
    <ul class="trial-list">${ex}</ul>
    ${live}
    <p class="sub" style="margin-top:12px;color:var(--faint)">Snapshot pulled ${htmlEscape(TRIALS_PULLED)} via ClinicalTrials.gov API v2. The count is condition-level at the listed phase; the link filters the current list to trials whose outcome measures mention <b>${htmlEscape(term)}</b>.</p>
  </div>`;
}

export function esc(t){return t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}
// HTML-escape untrusted text before it enters an innerHTML sink (forks/PRs bring untrusted data).
export function htmlEscape(s){return String(s==null?"":s).replace(/[&<>"']/g,(c)=>(({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]));}
// Allowlist link schemes so a `javascript:` citation URL can't become click-to-execute.
export function safeHref(u){const s=String(u==null?"":u).trim();return /^(https?:|mailto:)/i.test(s)?s:"#";}
export function hl(text,tokens){let out=text;tokens.forEach(t=>{if(t)out=out.replace(new RegExp("("+esc(t)+")","ig"),"<mark>$1</mark>");});return out;}
export function takeaway(c){
  if(c.burden.dir==="tighten")return "\u25B2 Bar raised";
  const bt=c.burden;
  const lever=(bt.time>=bt.size&&bt.time>=bt.cost)?"Faster":(bt.size>=bt.cost?"Smaller":"Cheaper");
  return "\u25BC "+lever+" trials";
}
export function takeawayLong(c){
  if(c.burden.dir==="tighten")return "Takeaway — the bar rose: deeper or harder endpoints mean larger, costlier trials. The edge goes to well-capitalized, best-in-class programs, not fast followers.";
  const bt=c.burden;
  const lever=(bt.time>=bt.size&&bt.time>=bt.cost)?"read out sooner":(bt.size>=bt.cost?"need fewer patients":"cost less");
  const leadtxt=(c.lead==="established"||c.lead==="landmark")?"a long-standing shift":"roughly "+c.lead+" after the consortium signal";
  return "Takeaway — trials got easier: they "+lever+", "+leadtxt+". A lower barrier invites new entrants, so check how crowded the space already is before building here.";
}
export function category(c){
  if(c.burden.dir==="tighten")return "raised";
  const bt=c.burden;
  if(bt.time>=bt.size&&bt.time>=bt.cost)return "faster";
  if(bt.size>=bt.cost)return "smaller";
  return "cheaper";
}
export function matchFilter(c,f){
  if(f==="all")return true;
  if(f==="raised")return c.burden.dir==="tighten";
  if(c.burden.dir!=="ease")return false;
  if(f==="faster")return c.burden.time>=4;
  if(f==="smaller")return c.burden.size>=4;
  if(f==="cheaper")return c.burden.cost>=4;
  return true;
}
