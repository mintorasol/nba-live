export const BASE="https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
// ESPN's reported start time was one hour later than observed tip-off.
export const MATCH_START_OFFSET_MS=60*60*1000;
export function scheduledMatchStart(value){const time=Date.parse(value??"");return Number.isFinite(time)?time-MATCH_START_OFFSET_MS:null}
export const dayET=(date=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(date));
export function esc(v){return String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]))}
export function teamCode(v){return ({GS:"GSW",NY:"NYK",NO:"NOP",SA:"SAS",UTAH:"UTA",WSH:"WAS",PHO:"PHX",BRK:"BKN"})[v]||v||"—"}
const espnCode=v=>({GSW:"gs",NYK:"ny",NOP:"no",SAS:"sa",UTA:"utah",WAS:"wsh",PHX:"phx",BKN:"bkn"})[teamCode(v)]||String(v||"").toLowerCase();
function verifiedImage(url,type){try {let u=new URL(url);let p=type==="logo"?/^\/i\/teamlogos\/nba\/500\/(?:scoreboard\/)?[a-z0-9]+\.png$/i:/^\/i\/headshots\/nba\/players\/full\/\d{1,12}\.png$/;return u.protocol==="https:"&&u.hostname==="a.espncdn.com"&&p.test(u.pathname)?u.origin+u.pathname:""}catch{return ""}}
export const safeLogo=t=>verifiedImage(t?.logo,"logo")||(/^[a-z0-9]+$/.test(espnCode(t?.abbreviation))?"https://a.espncdn.com/i/teamlogos/nba/500/"+espnCode(t?.abbreviation)+".png":"");
export function safePhoto(a){const id=String(a?.id||"");const u=verifiedImage(a?.headshot?.href,"headshot");return u&&(!id||u.endsWith("/"+id+".png"))?u:/^\d{1,12}$/.test(id)?"https://a.espncdn.com/i/headshots/nba/players/full/"+id+".png":""}
export function img(url,cl="",alt=""){return url?'<img class="'+esc(cl)+'" src="'+esc(url)+'" alt="'+esc(alt)+'" onerror="this.style.visibility=\'hidden\'">':""}
export function color(t,fallback="#28598d"){return /^[0-9a-fA-F]{6}$/.test(t?.color||"")?"#"+t.color:fallback}
export function pale(c,strength=.12){let a=c.replace("#","");return "#"+[0,2,4].map(i=>Math.round(255+(parseInt(a.slice(i,i+2),16)-255)*strength).toString(16).padStart(2,"0")).join("")}
export async function fetchJson(url,timeout=15000){let res=await fetch(url,{headers:{Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(timeout)});if(!res.ok)throw Error("Provider HTTP "+res.status);return res.json()}
export const loadBoard=date=>fetchJson(BASE+"/scoreboard?dates="+encodeURIComponent(date.replace(/-/g,""))+"&limit=100");
export const loadSummary=id=>fetchJson(BASE+"/summary?event="+encodeURIComponent(id),9000);
export function competition(e){return e?.competitions?.[0]||e?.header?.competitions?.[0]}
export function ordered(c){return [c?.competitors?.find(t=>t.homeAway==="away"),c?.competitors?.find(t=>t.homeAway==="home")]}
export function state(c){return c?.status?.type?.state||"pre"}
export function record(t){return (t?.record||t?.records||[]).find(x=>x.type==="total")?.summary||"—"}
export function etTime(d){try{return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"}).format(new Date(d))+" ET"}catch{return "—"}}
export function etStartTime(d){const start=scheduledMatchStart(d);if(start===null)return "—";return etTime(start)}
export function listRows(d,id){const t=(d.boxscore?.players||[]).find(x=>String(x.team?.id)===String(id));if(!t)return [];const rs=[];for(const s of t.statistics||[])for(const row of s.athletes||[]){if(!row.athlete?.id)continue;rs.push({...row,values:Object.fromEntries((s.labels||s.names||[]).map((k,i)=>[k,row.stats?.[i]??"—"]))})}return [...new Map(rs.map(x=>[String(x.athlete.id),x])).values()]}
export function statsFor(d,id){return (d.boxscore?.teams||[]).find(x=>String(x.team?.id)===String(id))?.statistics||[]}
export function statValue(d,id,key){return statsFor(d,id).find(x=>x.name===key)?.displayValue??"—"}
