// Auto-split from the original single-file build; logic is verbatim.
import { AREAS, IND, fy, pct } from "../../lib/data";
import { band, buildOf } from "../../lib/scoring";
import { app } from "../dom";
import { bandHTML, barsHTML, citesOf, ctLink, hl, htmlEscape, matchFilter, renderNav, safeHref, takeaway, takeawayLong, wsMini } from "../components";

export function renderAtlas(areaId){
  renderNav("atlas");
  // Feature: shareable state. The area may carry a query string (#/atlas/all?q=…&f=…&s=…);
  // restore search/filter/sort from it so any view can be bookmarked or sent as a link.
  const [rawArea,qs]=String(areaId==null?"":areaId).split("?");
  const params=new URLSearchParams(qs||"");
  let curArea=(rawArea==="all"||AREAS.find(a=>a.id===rawArea))?rawArea:"oncology";
  let curFilter=["faster","smaller","cheaper","raised"].includes(params.get("f")||"")?params.get("f")!:"all";
  let curSort=["build","crowd"].includes(params.get("s")||"")?params.get("s")!:"default";
  const initialQ=params.get("q")||"";
  const blurbFor=id=>id==="all"?("Every tracked indication across all "+AREAS.length+" areas on one timeline."):(AREAS.find(a=>a.id===id)?.blurb ?? "");
  const opts='<option value="all"'+(curArea==="all"?" selected":"")+'>All areas ('+IND.length+')</option>'+AREAS.map(a=>`<option value="${a.id}" ${a.id===curArea?"selected":""}>${a.name} (${IND.filter(x=>x.area===a.id).length})</option>`).join("");
  const chips=["EASI-75","PASI 90","MRD","ctDNA","pCR","ORR","HbA1c","LDL-C","eGFR slope","NfL","amyloid PET","viral load"];
  app.innerHTML=`
    <div class="head">
      <div class="eyebrow">Endpoint Evolution Atlas</div>
      <h1 class="headline">Where the trial changed — and who saw it coming.</h1>
      <p class="thesis">The endpoint that wins a pivotal trial keeps migrating. Each shift reshapes trial cost, time, and size — and a consortium's evidence usually lands years before the FDA acts. Search a disease or endpoint, pick one area or all of them, and filter by how the trial changed.</p>
    </div>
    <div class="search-box" style="margin:22px 0 6px"><span class="ico">&#9906;</span><input id="atlasSearch" type="search" placeholder="Search a disease or endpoint (e.g. EASI-75, MRD, diabetes)…" autocomplete="off"></div>
    <div class="chips" id="chips">${chips.map(c=>`<button data-q="${c}">${c}</button>`).join("")}</div>
    <div class="controls">
      <div class="area-select"><select id="areaSel" aria-label="Therapeutic area">${opts}</select></div>
      <div class="area-blurb" id="areaBlurb">${blurbFor(curArea)}</div>
      <div class="count">${IND.length} indications · ${AREAS.length} areas</div>
    </div>
    <div class="filters" id="atlasFilters" style="margin-top:6px">
      <span class="filt-label">Filter:</span>
      <button data-f="all" class="${curFilter==='all'?'on':''}">All</button>
      <button data-f="faster" class="${curFilter==='faster'?'on':''}">&#9660; Faster trials</button>
      <button data-f="smaller" class="${curFilter==='smaller'?'on':''}">&#9660; Smaller trials</button>
      <button data-f="cheaper" class="${curFilter==='cheaper'?'on':''}">&#9660; Cheaper trials</button>
      <button data-f="raised" class="${curFilter==='raised'?'on':''}">&#9650; Bar raised</button>
    </div>
    <div class="filters" id="atlasSort" style="margin-top:6px">
      <span class="filt-label">Sort:</span>
      <button data-s="default" class="${curSort==='default'?'on':''}">Timeline order</button>
      <button data-s="build" class="${curSort==='build'?'on':''}">&#9670; Opportunity (BUILD)</button>
      <button data-s="crowd" class="${curSort==='crowd'?'on':''}">&#9670; Least crowded</button>
    </div>
    <div class="legend">
      <span><span class="lg-diamond"></span>Consortium signal</span>
      <span><span class="lg-node"></span>FDA action</span>
      <span><span class="lg-band"></span>Lead-time (easing)</span>
      <span><span class="lg-tight"></span>Bar raised (counter-case)</span>
      <span><span class="lg-later"></span>Later / earlier step</span>
    </div>
    <div id="atlasBody"></div>
  `;
  const searchInput=document.getElementById("atlasSearch") as HTMLInputElement;
  const areaSel=document.getElementById("areaSel");
  const body=document.getElementById("atlasBody");
  searchInput.value=initialQ;
  // Mirror state into the URL (without a reload) so the current view is a shareable link.
  function syncURL(){
    const p=new URLSearchParams();
    const q=(searchInput.value||"").trim();
    if(q)p.set("q",q);
    if(curFilter!=="all")p.set("f",curFilter);
    if(curSort!=="default")p.set("s",curSort);
    const s=p.toString();
    history.replaceState(null,"","#/atlas/"+curArea+(s?"?"+s:""));
  }
  const axis=[];for(let y=1996;y<=2028;y+=4)axis.push(`<div class="tick" style="left:${pct(y)}%">${y}</div>`);
  function laneHTML(c,showArea,searching,tokens){
    const t=c.burden.dir==="tighten";
    const area=AREAS.find(a=>a.id===c.area);
    const areaTag=showArea?`<span class="lane-area">${area.name}</span>`:"";
    const nm=searching?hl(c.name,tokens):c.name;
    const tr=searching?hl(c.old,tokens)+" &rarr; "+hl(c.neu,tokens):c.old+" &rarr; "+c.neu;
    return `<div class="lane" data-id="${c.id}">
      <div class="lane-head" tabindex="0" role="button" aria-expanded="false" aria-label="${c.name}, ${c.old} to ${c.neu}">
        <div class="rail">
          ${areaTag}
          <div class="ind">${nm}<span class="caret"></span></div>
          <div class="trans">${tr}</div>
          <div class="etype">${c.etype}</div>
          <span class="takeaway ${t?'tk-tight':'tk-ease'}">${takeaway(c)}</span>
          <div class="burden">
            <span class="b">Cost <span class="bars">${barsHTML(c.burden.cost,c.burden.dir)}</span></span>
            <span class="b">Time <span class="bars">${barsHTML(c.burden.time,c.burden.dir)}</span></span>
            <span class="b">Size <span class="bars">${barsHTML(c.burden.size,c.burden.dir)}</span></span>
          </div>
        </div>
        ${bandHTML(c)}
      </div>
      <div class="drawer"><div class="drawer-pad"><div class="drawer-grid">
        <div>
          <div class="d-takeaway ${t?'tk-tight':'tk-ease'}">${takeawayLong(c)}</div>
          <div class="d-row"><div class="d-k">Consortium signal</div><div class="d-v">${c.consortium.name}${c.consortium.artifact?`<br><span style="color:var(--muted)">${c.consortium.artifact}</span>`:""} · <span class="cyr">${fy(c.consortium.year)}</span></div></div>
          <div class="d-row"><div class="d-k">FDA action</div><div class="d-v">${c.fda.instrument} — ${c.fda.label} · <span class="yr">${fy(c.fda.year)}</span></div></div>
          <div class="d-row"><div class="d-k">Why it ${t?"raises the bar":"eases the trial"}</div><div class="d-v">${c.why}</div></div>
          ${c.note?`<div class="d-note">${c.note}</div>`:""}
        </div>
        <div class="side-card">
          <div class="lead-big ${t?'tighten':''}">${c.lead}</div>
          <div class="lead-cap">consortium signal → FDA action</div>
          <div class="ws-mini">${wsMini(c)}</div>
          <div class="cites">${citesOf(c).map(x=>`<a href="${safeHref(x.u)}" target="_blank" rel="noopener">${htmlEscape(x.t)}</a>`).join("")}</div>
          <a class="fullpage" href="#/indication/${c.id}">Open full page →</a>
          <a class="fullpage" href="${safeHref(ctLink(c))}" target="_blank" rel="noopener" style="margin-left:8px">Live trials ↗</a>
        </div>
      </div></div></div>
    </div>`;
  }
  function fill(){
    const q=(searchInput.value||"").trim();
    const tokens=q.toLowerCase().split(/\s+/).filter(Boolean);
    const searching=tokens.length>0;
    let cases;
    if(searching){
      cases=IND.filter(c=>{const area=AREAS.find(a=>a.id===c.area);const hay=[c.name,c.old,c.neu,c.etype,area.name,c.consortium.name,c.why].join(" ").toLowerCase();return tokens.every(t=>hay.includes(t));});
    } else if(curArea==="all"){ cases=IND.slice(); }
    else { cases=IND.filter(c=>c.area===curArea); }
    if(curFilter!=="all") cases=cases.filter(c=>matchFilter(c,curFilter));
    let sortNote="";
    if(curSort!=="default"){
      const scored=cases.filter(c=>buildOf(c)), unscored=cases.filter(c=>!buildOf(c));
      if(curSort==="build") scored.sort((a,z)=>buildOf(z).score-buildOf(a).score);
      else scored.sort((a,z)=>buildOf(z).pip-buildOf(a).pip);
      cases=scored.concat(unscored);
      sortNote=` · sorted by ${curSort==="build"?"build opportunity":"whitespace"} (${scored.length} of ${cases.length} have Convoke coverage; the rest keep timeline order at the end)`;
    }
    const showArea=searching||curArea==="all";
    const lanes=cases.map(c=>laneHTML(c,showArea,searching,tokens)).join("")||'<div class="nores" style="padding:24px">No matches.</div>';
    const filtNote=(curFilter!=="all"?(" · "+(curFilter==="raised"?"bar-raised":curFilter)+" only"):"")+sortNote;
    let head="";
    if(searching) head=`<div class="summary" style="margin:2px 0 14px"><h2>${cases.length} result${cases.length===1?'':'s'} for &ldquo;${q}&rdquo;${filtNote}</h2><p>Matching indications across all areas — the searched term is highlighted. Click any lane to expand its endpoint evolution.</p></div>`;
    else if(curArea==="all") head=`<div class="summary" style="margin:2px 0 14px"><h2>All areas — ${cases.length} indication${cases.length===1?'':'s'}${filtNote}</h2><p>Every tracked endpoint change on one timeline; the tag on each lane shows its area. Use the filters to isolate faster, smaller, cheaper, or bar-raised shifts.</p></div>`;
    else if(curSort!=="default") head=`<div class="summary" style="margin:2px 0 14px"><h2>${AREAS.find(a=>a.id===curArea)?.name ?? curArea} — ${cases.length} indication${cases.length===1?'':'s'}${filtNote}</h2><p>Ranked by Convoke pipeline data rather than chronology. Lanes without Convoke coverage keep timeline order at the end.</p></div>`;
    let summary="";
    if(!searching && curArea!=="all"){
      const lad=cases.slice().sort((a,z)=>z.leadNum-a.leadNum);
      summary=`<div class="summary"><h2>The recurring lead-time — ${AREAS.find(a=>a.id===curArea)?.name ?? curArea}</h2><p>Consortium evidence precedes the regulatory event. Reading the left edge of each band is how you position ahead of the policy. Rust marks counter-cases where the endpoint tightened.</p><div class="ladder">${lad.map(c=>{const col=c.burden.dir==='tighten'?'var(--rust)':'var(--teal)';return `<div class="rung"><div class="lbl">${c.neu} · ${c.name}</div><div class="meter"><div class="fill" style="width:${Math.min(c.leadNum/8,1)*100}%;background:${col}"></div></div><div class="val" style="color:${col}">${c.leadNum>=1?c.leadNum.toFixed(1)+' yr':'—'}</div></div>`;}).join("")}</div></div>`;
    }
    body.innerHTML=`${head}<div class="chart"><div class="chart-inner"><div class="axis">${axis.join("")}</div>${lanes}</div></div>${summary}`;
    syncURL();
    document.querySelectorAll("#atlasBody .lane-head").forEach(h=>{
      const toggle=()=>{const lane=h.closest(".lane")!;const open=lane.classList.toggle("open");h.setAttribute("aria-expanded",String(open));};
      h.addEventListener("click",e=>{if((e.target as HTMLElement).closest(".node"))return;toggle();});
      h.addEventListener("keydown",e=>{const ke=e as KeyboardEvent;if(ke.key==="Enter"||ke.key===" "){e.preventDefault();toggle();}});
    });
  }
  searchInput.addEventListener("input",fill);
  document.getElementById("chips").addEventListener("click",e=>{const btn=(e.target as HTMLElement).closest("button") as HTMLElement;if(!btn)return;searchInput.value=btn.dataset.q!;fill();searchInput.focus();});
  document.getElementById("atlasFilters").addEventListener("click",e=>{const btn=(e.target as HTMLElement).closest("button") as HTMLElement;if(!btn)return;curFilter=btn.dataset.f!;document.querySelectorAll("#atlasFilters button").forEach(x=>x.classList.toggle("on",x===btn));fill();});
  document.getElementById("atlasSort").addEventListener("click",e=>{const btn=(e.target as HTMLElement).closest("button") as HTMLElement;if(!btn)return;curSort=btn.dataset.s!;document.querySelectorAll("#atlasSort button").forEach(x=>x.classList.toggle("on",x===btn));fill();});
  areaSel.addEventListener("change",e=>{curArea=(e.target as HTMLInputElement).value;searchInput.value="";document.getElementById("areaBlurb").textContent=blurbFor(curArea);fill();});
  fill();
}
