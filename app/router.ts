// Auto-split from the original single-file build; logic is verbatim.
import { renderAtlas } from "./views/atlas";
import { renderIndication } from "./views/indication";
import { renderWhitespace } from "./views/whitespace";
import { renderTracker } from "./views/tracker";

export function route(){
  const parts=(location.hash.slice(1)||"/atlas/oncology").split("/").filter(Boolean);
  window.scrollTo(0,0);
  if(parts[0]==="indication")return renderIndication(parts[1]);
  if(parts[0]==="whitespace")return renderWhitespace();
  if(parts[0]==="tracker")return renderTracker(parts[1]);
  return renderAtlas(parts[1]||"oncology");
}
window.addEventListener("hashchange",route);
route();
