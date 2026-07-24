// Auto-split from the original single-file build; logic is verbatim.
import { W, band, buildOf, crowdLabel, fmtP, fmtUS, pipScore, setStrategy } from "../../lib/scoring";
import { CONVOKE, CONVOKE_EXCLUDE, CONVOKE_META, DISEASES, IND, PIP_MAX } from "../../lib/data";
import { app } from "../dom";
import { buildClass, crowdClass, renderNav } from "../components";

export let wsSortKey="score", wsSortDir=-1;
export function wsRows(){
  const rows=[];
  IND.forEach(c=>{
    if(CONVOKE_EXCLUDE[c.id])return;
    const bs=buildOf(c);
    // Only scored rows (a Convoke program count exists) appear in the table.
    // Un-pulled indications are omitted rather than shown as blank rows; the
    // coverage meter above still reports how many of the 154 are covered.
    if(!bs)return;
    const e=bs.epi;
    rows.push({name:c.name,area:c.area,id:c.id,cname:bs.cname,programs:bs.programs,
      pip:bs.pip,score:bs.score,crowd:bs.crowd,match:bs.match,
      per100k:e?e.per100k:null,pre:e?e.pre:null,band:e?e.band:null,
      us:e?e.us:null,rdep:e?e.rdep:false,genetic:e?e.genetic:false,
      badge:c.burden.dir==="tighten"?"tighten":"ease",partial:bs.partial});
  });
  DISEASES.forEach(d=>{
    const k=d.convoke; if(!k||k.programs==null)return;
    const pip=pipScore(k.programs);
    const wsum=W.pip+W.ease; // no endpoint change -> ease contributes 0
    rows.push({name:d.name,area:d.area||null,id:d.atlasId,cname:k.cname||d.name,
      programs:k.programs,pip,score:Math.round(100*((W.pip*(pip/7))/wsum)),
      crowd:crowdLabel(pip),match:"exact",badge:"none",partial:true});
  });
  return rows;
}
export function renderWhitespace(){
  renderNav("whitespace");
  let rows=wsRows();
  const covered=Object.keys(CONVOKE).length, excluded=Object.keys(CONVOKE_EXCLUDE).length;
  const scoreable=IND.length-excluded;
  const badgeHTML=b=>b==="ease"?'<span class="wsb wsb-ease">easing</span>'
    :b==="tighten"?'<span class="wsb wsb-tight">tightened</span>'
    :'<span class="wsb wsb-none">no change</span>';
  app.innerHTML=`
    <div class="head">
      <div class="eyebrow">Whitespace explorer</div>
      <h1 class="headline">Where an easing endpoint meets an empty field.</h1>
      <p class="thesis">Every disease ranked by <b>build opportunity</b> — pipeline whitespace from Convoke's Program Tracker, crossed with population scale and how the endpoint is moving. Sort any column. An easing endpoint plus few active programs is the build quadrant; <b>no endpoint change</b> plus high unmet need is the create-the-endpoint quadrant, the highest-alpha and highest-risk of the four.</p>
    </div>
    <div class="cov">
      <div class="covrow"><span class="covk">Atlas coverage</span><span class="covv">${covered} of ${scoreable} scoreable indications</span></div>
      <div class="covbar"><div class="covfill" style="width:${(covered/scoreable*100).toFixed(1)}%"></div></div>
      <p class="covnote"><b>${excluded}</b> cross-cutting rows (tissue-agnostic, vaccines-general) are excluded by design — crowding is not meaningful for them. <b>${DISEASES.length}</b> non-Atlas diseases loaded of Convoke's ~2,443: the wider universe needs the Unmet Needs export, which is not available over the MCP. Program counts are live from the Convoke Program Tracker (${CONVOKE_META.pulled}). <b>PRE is reconstructed</b> from prevalence per 100,000 using Convoke's stated rule — those prevalence figures are first-pass literature estimates, <b>not</b> Convoke values. Still missing: <b>EFF, SAF and CON</b>, which are LLM-scored judgements obtainable only from the Unmet Needs export — so Build currently runs on <b>65% of the formula</b>.</p>
    </div>
    <p class="warn"><b>Read this before ranking on it.</b> The score now covers whitespace, population scale and endpoint easing — but it still has <b>no measure of whether the disease is already well treated</b>. That is the EFF dimension, and it carries the single largest weight (25 of 100) in the full formula. Chronic myeloid leukaemia currently tops this table on a moderate program count and an easing endpoint, but CML is close to a solved disease: residual burden after standard of care is low, so a loaded EFF would push it far down. Treat high provisional scores in well-served indications as <b>artefacts, not opportunities</b>, until the unmet-need export lands.</p>
    <p class="warn2"><b>Coverage still skews crowded.</b> The ${covered} indications pulled so far are weighted toward oncology, haematology and major neuro — the densest end of the field — so most rows read Crowded. A handful of lower-competition indications now surface as <b>Open</b> or <b>Moderate</b> as rarer areas come in; the genuine ultra-orphan whitespace should grow as the remaining rows are pulled. The Open / Moderate / Crowded thresholds are held at the spec's absolute PIP scale (Open&nbsp;&ge;5, Moderate&nbsp;3&ndash;4, Crowded&nbsp;&lt;3) rather than rebased to this sample, so they stay comparable as coverage expands.</p>
    <div class="filters" id="wsBand" style="margin:4px 0 6px">
      <span class="filt-label">Prevalence:</span>
      <button data-b="all" class="on">All</button>
      <button data-b="Ultra-orphan">Ultra-orphan</button>
      <button data-b="Rare">Rare</button>
      <button data-b="Uncommon">Uncommon</button>
      <button data-b="Common">Common</button>
      <button data-b="Widespread">Widespread</button>
    </div>
    <div class="filters" id="wsStrat" style="margin:0 0 14px">
      <span class="filt-label">Strategy:</span>
      <button data-v="balanced" class="on">Balanced</button>
      <button data-v="rare">&#9670; Rare-disease fund (PRE&darr;, +10 RDEP)</button>
    </div>
    <div class="wstable-wrap"><table class="wstable" id="wst">
      <thead><tr>
        <th data-k="name" class="l">Disease</th>
        <th data-k="badge">Endpoint</th>
        <th data-k="per100k">Prevalence /100k</th>
        <th data-k="us">US patients</th>
        <th data-k="pre">PRE /7</th>
        <th data-k="band">Band</th>
        <th data-k="programs">Programs</th>
        <th data-k="pip">Whitespace /7</th>
        <th data-k="score">Build /100</th>
      </tr></thead>
      <tbody></tbody>
    </table></div>
    <p class="foot"><b>How to read it.</b> Whitespace (PIP) reconstructs Convoke's Pipeline dimension from its own source — the count of active clinical-stage programs, mapped on a log scale because counts span three orders of magnitude (8 to ${PIP_MAX}). A <b>broad match</b> tag means the Convoke node is wider than the Atlas row, so crowding is overstated for that specific setting. Analytical research, not investment advice.</p>
  `;
  let curBand="all";
  function paint(){
    const base=curBand==="all"?rows:rows.filter(x=>x.band===curBand);
    const r=base.slice().sort((a,z)=>{
      const k=wsSortKey;
      // rows awaiting a Convoke pull sink below scored rows, except when
      // sorting on a purely epidemiological column
      if(!["per100k","us","pre","band","name"].includes(k)){
        if(a.pending&&!z.pending)return 1;
        if(!a.pending&&z.pending)return -1;
      }
      if(k==="crowd")return (z.pip-a.pip)*(wsSortDir===-1?1:-1); // Open first, by underlying whitespace
      if(k==="band")return ((a.per100k==null?Infinity:a.per100k)-(z.per100k==null?Infinity:z.per100k))*(wsSortDir===-1?1:-1); // rarest first
      if(k==="name"||k==="badge")return String(a[k]).localeCompare(String(z[k]))*wsSortDir*-1;
      const av=a[k]==null?-Infinity:a[k], zv=z[k]==null?-Infinity:z[k];
      return (zv-av)*(wsSortDir===-1?1:-1);
    });
    document.querySelector("#wst tbody").innerHTML=r.map(x=>`<tr>
      <td class="l">${x.id?`<a href="#/indication/${x.id}">${x.name}</a>`:x.name}${x.match==="broad"?'<span class="bm" title="Convoke node is wider than this atlas row — crowding overstated">broad</span>':""}${x.rdep?'<span class="rdep" title="Ultra-rare genetic, under 1,000 US patients — FDA Rare Disease Evidence Principles">RDEP</span>':""}</td>
      <td>${badgeHTML(x.badge)}</td>
      <td class="num">${x.per100k!=null?fmtP(x.per100k):"—"}</td>
      <td class="num">${x.us!=null?fmtUS(x.us):"—"}</td>
      <td class="num">${x.pre!=null?x.pre.toFixed(1):"—"}</td>
      <td>${x.band?`<span class="bandtag bt-${x.band.split(" ")[0].toLowerCase().replace("-","")}">${x.band}</span>`:"—"}</td>
      <td class="num">${x.programs!=null?x.programs:'<span class="pend">pending</span>'}</td>
      <td class="num">${x.pip!=null?`${x.pip.toFixed(1)} <span class="cwtag ${crowdClass(x.crowd)}">${x.crowd}</span>`:"—"}</td>
      <td class="num ${x.score!=null?buildClass(x.score):''}">${x.score!=null?`<b>${x.score}</b>`:"—"}</td>
    </tr>`).join("")||'<tr><td colspan="9" class="l" style="padding:20px;color:var(--faint)">No rows match this filter.</td></tr>';
    document.querySelectorAll("#wst th").forEach(th=>th.classList.toggle("sorted",(th as HTMLElement).dataset.k===wsSortKey));
  }
  document.querySelectorAll("#wst th").forEach(th=>th.addEventListener("click",()=>{
    const k=(th as HTMLElement).dataset.k;
    if(k===wsSortKey)wsSortDir*=-1; else {wsSortKey=k;wsSortDir=-1;}
    paint();
  }));
  document.getElementById("wsBand").addEventListener("click",e=>{
    const b=(e.target as HTMLElement).closest("button") as HTMLElement; if(!b)return;
    curBand=b.dataset.b;
    document.querySelectorAll("#wsBand button").forEach(x=>x.classList.toggle("on",x===b));
    paint();
  });
  document.getElementById("wsStrat").addEventListener("click",e=>{
    const b=(e.target as HTMLElement).closest("button") as HTMLElement; if(!b)return;
    setStrategy(b.dataset.v);
    document.querySelectorAll("#wsStrat button").forEach(x=>x.classList.toggle("on",x===b));
    rows=wsRows(); paint();
  });
  paint();
}
