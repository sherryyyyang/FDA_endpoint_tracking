// Auto-split from the original single-file build; logic is verbatim.
import { AREAS, DISEASES, IND, fy } from "../../lib/data";
import { app } from "../dom";
import { barsHTML, citesOf, epiBox, htmlEscape, renderNav, safeHref, scoutOf, takeaway, takeawayLong, trialsBox, wsBox } from "../components";

export function renderIndication(id){
  renderNav(null);
  const c=IND.find(x=>x.id===id);
  if(!c){location.hash="#/atlas/oncology";return;}
  const area=AREAS.find(a=>a.id===c.area)||{id:c.area,name:c.area,blurb:""};
  const t=c.burden.dir==="tighten";
  app.innerHTML=`
    <a class="back" href="#/atlas/${c.area}">← ${area.name} atlas</a>
    <div class="ip-head">
      <div class="ip-area">${area.name} · ${c.etype}</div>
      <h1 class="ip-title">${c.name}</h1>
      <div class="ip-trans"><b>${c.old}</b><span class="arw">→</span><b>${c.neu}</b></div>
      <div class="metricrow" style="margin-top:20px;max-width:560px">
        <div class="metric"><div class="mk">Lead-time</div><div class="mv" style="color:${t?'var(--rust)':'var(--teal)'}">${c.lead}</div></div>
        <div class="metric"><div class="mk">FDA action</div><div class="mv">${fy(c.fda.year)}</div></div>
        <div class="metric"><div class="mk">Direction</div><div class="mv">${t?"Bar raised":"Trial eased"}</div></div>
      </div>
      <div class="ip-takeaway ${t?'tk-tight':'tk-ease'}">${takeawayLong(c)}</div>
    </div>
    <div class="ip-grid">
      <div>
        <div class="ip-section"><h3>The shift</h3><p>${c.why}</p></div>
        <div class="ip-section"><h3>Consortium signal</h3><p>${c.consortium.name}</p>${c.consortium.artifact?`<p class="sub">${c.consortium.artifact} · ${fy(c.consortium.year)}</p>`:`<p class="sub">${fy(c.consortium.year)}</p>`}</div>
        <div class="ip-section"><h3>Regulatory path</h3><p>${c.fda.instrument} — ${c.fda.label}</p><p class="sub">${fy(c.fda.year)}</p>${c.later?`<p class="sub" style="margin-top:6px">${c.later.before?"Earlier":"Later"}: ${c.later.label} · ${fy(c.later.year)}</p>`:""}</div>
        ${c.note?`<div class="ip-section"><h3>Caveat</h3><div class="d-note">${c.note}</div></div>`:""}
        <div class="ip-section"><h3>Sources</h3><div class="cites">${citesOf(c).map(x=>`<a href="${safeHref(x.u)}" target="_blank" rel="noopener">${htmlEscape(x.t)}</a>`).join("")}</div></div>
      </div>
      <div>
        <div class="scout"><h3>Who to scout</h3><ul>${scoutOf(c).map(s=>`<li>${s}</li>`).join("")}</ul></div>
        ${trialsBox(c)}
        ${epiBox(c)}
        ${wsBox(c)}
        <div class="ip-section" style="margin-top:22px"><h3>Trial-burden estimate</h3>
          <div class="burden" style="margin-top:8px;flex-direction:column;gap:8px">
            <span class="b">Cost <span class="bars">${barsHTML(c.burden.cost,c.burden.dir)}</span></span>
            <span class="b">Time <span class="bars">${barsHTML(c.burden.time,c.burden.dir)}</span></span>
            <span class="b">Size <span class="bars">${barsHTML(c.burden.size,c.burden.dir)}</span></span>
          </div>
          <p class="sub" style="margin-top:10px">Qualitative first-pass. ${t?"Rust bars indicate a higher bar (larger / harder trials).":"More filled = larger easing."}</p>
        </div>
      </div>
    </div>
    <p class="foot" style="margin-top:30px"><b>Sources:</b> live trial activity from ClinicalTrials.gov (API v2); program counts from the Convoke Program Tracker; prevalence is a first-pass literature estimate. Analytical tooling, not investment advice.</p>
  `;
}

/* ---------- Whitespace Explorer ----------
   The "all possible diseases" view. Rows = Atlas indications joined to Convoke
   + (once loaded) the DISEASES universe of diseases with no endpoint change.
   Endpoint badge: teal = easing, rust = tightened, grey = no endpoint change. */
