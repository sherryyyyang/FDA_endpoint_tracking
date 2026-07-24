// Auto-split from the original single-file build; logic is verbatim.
import { signalBuild } from "../../lib/scoring";
import { AREAS, SIGNALS, STAGE_NAMES } from "../../lib/data";
import { app } from "../dom";
import { buildClass, crowdClass, renderNav, safeHref } from "../components";

export function renderTracker(filter){
  renderNav("tracker");
  filter=filter||"all";
  const areasWith=AREAS.filter(a=>SIGNALS.some(s=>s.area===a.id));
  const fbtns=[["all","All"],...areasWith.map(a=>[a.id,a.name])].map(([id,n])=>`<button data-f="${id}" class="${filter===id?'on':''}">${n}</button>`).join("");
  const items=SIGNALS.filter(s=>filter==="all"||s.area===filter);
  const rank={Open:0,Moderate:1,Crowded:2};const b2l={Open:"High",Moderate:"Moderate",Crowded:"Lower"};
  // Sort by derived BUILD where we have real counts; signals still on the
  // qualitative read sort by their first-pass crowd, after the scored ones.
  items.sort((x,y)=>{
    const bx=signalBuild(x),by=signalBuild(y);
    if(bx&&by)return by.score-bx.score;
    if(bx&&!by)return -1;
    if(!bx&&by)return 1;
    return (rank[x.crowd]==null?1:rank[x.crowd])-(rank[y.crowd]==null?1:rank[y.crowd])||x.stage-y.stage;
  });
  const cards=items.map(s=>{
    const areaName=AREAS.find(a=>a.id===s.area)?.name ?? s.area;
    const stages=[1,2,3,4].map(n=>`<div class="stg ${n<=s.stage?(s.stage===4?'landed':'on'):''}"></div>`).join("");
    const landed=s.stage===4;
    return `<div class="scard">
      <div class="tag">${areaName}</div>
      <h3>${s.title}</h3>
      <div class="buildrow">${(()=>{const sb=signalBuild(s);
        if(!sb)return `<span class="crowd">Space: ${s.crowd||"—"}</span><span class="build build-${b2l[s.crowd]||'Moderate'}">Build: ${b2l[s.crowd]||"Moderate"}</span><span class="prov prov-q">first-pass</span>`;
        const shifted=sb.crowd!==s.crowd;
        return `<span class="crowd cwtag ${crowdClass(sb.crowd)}">Space: ${sb.crowd}</span>
          <span class="build ${buildClass(sb.score)}">Build: ${sb.score}/100</span>
          <span class="prov prov-d" title="${sb.programs} active clinical-stage programs across ${sb.n} of ${sb.total} linked indications">${sb.programs} programs${sb.n<sb.total?` · ${sb.n}/${sb.total} covered`:""}</span>
          ${shifted?`<span class="prov prov-shift" title="First-pass qualitative read said ${s.crowd}">was: ${s.crowd}</span>`:""}`;})()}</div>
      <div class="chg"><b>Changing:</b> ${s.change}</div>
      <div class="stages">${stages}</div>
      <div class="stage-label ${landed?'landed':''}">Stage ${s.stage}/4 — <b>${STAGE_NAMES[s.stage]}</b></div>
      <div class="latest"><span class="dt">${s.latest.date}</span> — ${s.latest.label}</div>
      <div class="sowhat"><b>So what:</b> ${s.sowhat}</div>
      <div class="buildwhy">${s.buildwhy||""}</div>
      <div class="scout-line"><b>Scout:</b> ${s.scout}</div>
      <a class="slink" href="${safeHref(s.link)}" target="_blank" rel="noopener">Source</a>
    </div>`;
  }).join("");
  app.innerHTML=`
    <div class="head">
      <div class="eyebrow">Signal tracker</div>
      <h1 class="headline">What's brewing — before it becomes policy.</h1>
      <p class="thesis">Active consortium efforts to change a standard endpoint, staged by how close they are to an FDA action. Cards are ranked by a first-pass <b>build opportunity</b> — combining how the endpoint is changing with how crowded the space is. The earlier the stage and the emptier the space, the more room to build before the move is priced.</p>
    </div>
    <div class="filters">${fbtns}</div>
    <div class="cards">${cards}</div>
    <p class="foot"><b>How to read it.</b> Stage 1–2 efforts are the alpha zone: evidence is forming but no FDA action has landed. <b>Build</b> ranks each space High / Moderate / Lower by combining the easing endpoint with how crowded the space is — <b>Space: Open</b> means few active programs (whitespace). This crowding read is a first-pass qualitative estimate; it is designed to be replaced by real pipeline counts (e.g. Convoke's Pipeline score, which counts active clinical-stage programs per indication) to produce a quantitative buildability rank.</p>
  `;
  document.querySelectorAll(".filters button").forEach(b=>{b.addEventListener("click",()=>{location.hash="#/tracker/"+(b as HTMLElement).dataset.f;});});
}
