import {competition,ordered} from "./data.js";
export const arr=v=>Array.isArray(v)?v:[];
export function footballPlays(d){
 const drives=[...arr(d?.drives?.previous),...(d?.drives?.current?[d.drives.current]:[])],all=[...drives.flatMap(x=>arr(x.plays)),...arr(d?.plays),...arr(d?.scoringPlays)],m=new Map();
 for(const p of all){if(!p||!p.text&&!p.shortText&&!p.type?.text)continue;const k=String(p.id??p.sequenceNumber??[p.period?.number,p.clock?.displayValue,p.text].join("|"));m.set(k,{...m.get(k),...p})}
 const sec=s=>{const a=String(s||"0:00").split(":").map(Number);return a.length===2?a[0]*60+a[1]:Number(a[0])||0};
 return [...m.values()].sort((a,b)=>{const ap=Number(a.period?.number||a.period||a._observedPeriod)||0,bp=Number(b.period?.number||b.period||b._observedPeriod)||0;if(ap!==bp)return ap-bp;const sa=String(a.sequenceNumber??""),sb=String(b.sequenceNumber??"");if(/^\d+$/.test(sa)&&/^\d+$/.test(sb)){const x=BigInt(sa),y=BigInt(sb);return x<y?-1:x>y?1:0}return sec(b.clock?.displayValue||b._observedClock)-sec(a.clock?.displayValue||a._observedClock)})
}
export function footballGroups(d,id){const t=arr(d?.boxscore?.players).find(x=>String(x.team?.id)===String(id));return arr(t?.statistics).map(s=>({title:s.text||s.displayName||s.name||"Player stats",labels:arr(s.labels).length?s.labels:arr(s.names),rows:arr(s.athletes).filter(x=>x?.athlete&&arr(x.stats).length)})).filter(s=>s.rows.length)}
export function footballMetrics(d,aid,bid){const f=id=>arr(arr(d?.boxscore?.teams).find(t=>String(t.team?.id)===String(id))?.statistics),a=f(aid),b=f(bid),m=new Map(),first=["totalYards","netPassingYards","rushingYards","firstDowns","thirdDownEff","fourthDownEff","turnovers","fumblesLost","interceptions","totalPenaltiesYards","possessionTime","totalDrives","yardsPerPlay","completionAttempts","sacksYardsLost","redZoneAttempts"];
 for(const x of [...a,...b])if(x?.name)m.set(x.name,x.label||x.displayName||x.name);let value=(x,k)=>x.find(v=>v.name===k)?.displayValue??"—";return [...m].sort((a,b)=>(first.includes(a[0])?first.indexOf(a[0]):99)-(first.includes(b[0])?first.indexOf(b[0]):99)).map(([k,label])=>({k,label,a:value(a,k),b:value(b,k)})).slice(0,16)}
// Field coordinates run from the away goal line (0) to the home goal line (100).
// Use only reported field positions, and keep the offense direction independent
// of the team whose half of the field contains the ball.
const numeric=(v,min,max)=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(+v)&&+v>=min&&+v<=max?+v:null;
const idOf=v=>String(v?.id??(typeof v==="string"||typeof v==="number"?v:""));
const norm=v=>String(v||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
function matchesTeam(t,name){
 const target=norm(name);
 if(!target)return false;
 const exact=[t?.abbreviation,t?.location,t?.name,t?.shortDisplayName,t?.displayName,t?.alternateAbbreviation,t?.altAbbreviation].map(norm);
 // ESPN sometimes uses the venue/display abbreviation in situation text
 // (e.g. AF) and a different scoreboard abbreviation (AFA).
 const initials=norm(String(t?.location||"").split(/\s+/).filter(Boolean).map(w=>w[0]).join(""));
 const known=String(t?.id)==="2005"?["AF","AFA"]:norm(t?.location)==="AIRFORCE"?["AF","AFA"]:[];
 return exact.includes(target)||target.length>=2&&initials===target||known.includes(target);
}
export function parseFieldYard(text,away,home){
 const v=String(text||"").trim().replace(/^.*\bat\s+/i,"");
 if(/(?:^|\bat\s+)(?:midfield|50(?:\s*(?:yd|yard(?:s)?))?)$/i.test(v))return 50;
 // Examples: "KENN 47", "4th & 10 at KENN 47", "at Tulsa 20".
 const m=v.match(/(?:^|\bat\s+)([A-Za-z0-9 .’'&-]+?)\s*(\d{1,2})(?:\s*(?:yd|yards?))?$/i);
 if(!m)return null;const yard=numeric(m[2],0,50);if(yard===null)return null;if(yard===50)return 50;
 const a=matchesTeam(away,m[1]),b=matchesTeam(home,m[1]);return a&&!b?yard:b&&!a?100-yard:null;
}
export function driveSituation(d,event,away=null,home=null){
 const c=competition(d),b=competition(event),teams=ordered(c||b);
 away=away||teams[0]?.team;home=home||teams[1]?.team;
 const cur=d?.drives?.current,latest=footballPlays(d).at(-1)||arr(cur?.plays).at(-1);
 // Do not merge stale scoreboard numeric fields into a newer summary situation.
 const candidates=[c?.situation,d?.situation,b?.situation].filter(v=>v&&Object.keys(v).length);
 const s=candidates.find(v=>v.possessionText||v.downDistanceText||v.shortDownDistanceText||numeric(v.yardsToEndzone,0,100)!==null||v.lastPlay)||candidates[0]||{};
 const samePlay=s.lastPlay&&latest&&String(s.lastPlay.id??"")!==""&&String(s.lastPlay.id)===String(latest.id);
 const last=samePlay?{...latest,...s.lastPlay,start:s.lastPlay.start||latest.start,end:s.lastPlay.end||latest.end}:s.lastPlay||latest,end=last?.end||{};
 const possession=idOf(s.possession)||idOf(end.team)||idOf(cur?.team);
 const direction=possession&&possession===idOf(away)?1:possession&&possession===idOf(home)?-1:0;
 const down=s.downDistanceText||s.shortDownDistanceText||end.downDistanceText||end.shortDownDistanceText||(end.down&&end.distance!=null?end.down+" & "+end.distance:"");
 const yard=s.possessionText||s.yardLineText||end.yardLineText||"";
 const sameEnd=!idOf(end.team)||idOf(end.team)===possession;
 let position=null;
 for(const label of [s.possessionText,s.yardLineText,s.downDistanceText,s.shortDownDistanceText]){
  position=parseFieldYard(label,away,home);if(position!==null)break;
 }
 let distance=numeric(s.yardsToEndzone,0,100);
 if(position===null&&distance!==null&&direction)position=direction===1?100-distance:distance;
 // Last reported play endpoint is a fallback only if no contradictory
 // possession is present and the active situation has no yard-line label.
 const currentLabel=s.possessionText||s.yardLineText||/\bat\s+/i.test(s.downDistanceText||"")||/\bat\s+/i.test(s.shortDownDistanceText||"");
 if(position===null&&sameEnd&&(!currentLabel||samePlay)){
  position=parseFieldYard(end.yardLineText||end.downDistanceText,away,home);
  if(position===null&&direction){const v=numeric(end.yardsToEndzone,0,100);if(v!==null)position=direction===1?100-v:v}
 }
 if(position!==null&&direction)distance=direction===1?100-position:position;
 else if(position===null)distance=null;
 const goal=/\bgoal\b/i.test(down);
 const toGo=numeric(s.distance??s.yardsToFirstDown??(sameEnd?end.distance:null),1,100)??numeric(down.match(/&\s*(\d+)/)?.[1],1,100);
 const target=position!==null&&direction?(goal?(direction===1?100:0):toGo!==null?Math.max(0,Math.min(100,position+direction*toGo)):null):null;
 const playType=String(last?.type?.text||"");
 const gain=/rush|pass|sack|run/i.test(playType)&&!(/intercept|fumble|return/i.test(playType))?numeric(last?.statYardage,-100,100):null;
 // Recorded start/end are displayed as a last-play trail, not a simulated play.
 const endpoint=point=>{
  if(!point)return null;
  const v=parseFieldYard(point.yardLineText||point.downDistanceText,away,home);
  if(v!==null)return v;
  const n=numeric(point.yardsToEndzone,0,100),pid=idOf(point.team);
  return n!==null&&pid===idOf(away)?100-n:n!==null&&pid===idOf(home)?n:null;
 };
 let from=endpoint(last?.start),to=endpoint(last?.end);
 // Explicit "to the TEAM 31" endpoints in play descriptions can supplement
 // missing coordinate objects. A yardage-derived start is only used for a
 // confirmed run/pass/sack, with an identified offense and no penalty/turnover.
 const text=String(last?.text||last?.shortText||"");
 if(to===null){const m=text.match(/\bto (?:the )?([A-Za-z.'’&-]+\s*\d{1,2})(?=\b)/i);if(m)to=parseFieldYard(m[1],away,home)}
 if(from===null&&to!==null&&gain!==null&&direction&&idOf(last?.team)===possession&&!/penalty|fumble|intercept|return|no play/i.test(text)){
  const start=to-gain*direction;if(start>=0&&start<=100)from=start;
 }
 if(position===null&&to!==null&&sameEnd&&samePlay&&!currentLabel){position=to;distance=direction===1?100-position:direction===-1?position:null}
 const trail=from!==null&&to!==null&&from!==to?{from,to}:null;
 return {possession,direction,position,distance,target,down,yard,drive:cur?.description||"",last,gain,trail};
}
export function footballLeaders(d,t){const g=arr(d?.leaders).find(x=>String(x.team?.id)===String(t.team?.id));return arr(g?.leaders||t.leaders).map(x=>({title:x.displayName||x.name||"Leader",entry:arr(x.leaders)[0]})).filter(x=>x.entry?.athlete)}
export const scoringEvents=d=>footballPlays(d).filter(p=>p.scoringPlay===true||p.scoringPlay===1||+p.scoreValue>0&&/touchdown|field goal good|safety|extra point good/i.test(p.type?.text||p.text||""));
