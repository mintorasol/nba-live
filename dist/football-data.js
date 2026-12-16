import {competition,ordered} from "./data.js";
export const arr=v=>Array.isArray(v)?v:[];
export function footballPlays(d){
 const drives=[...arr(d?.drives?.previous),...(d?.drives?.current?[d.drives.current]:[])],all=[...drives.flatMap(x=>arr(x.plays)),...arr(d?.plays),...arr(d?.scoringPlays)],m=new Map();
 for(const p of all){if(!p||!p.text&&!p.shortText&&!p.type?.text)continue;const k=String(p.id??p.sequenceNumber??[p.period?.number,p.clock?.displayValue,p.text].join("|"));m.set(k,{...m.get(k),...p})}
 const sec=s=>{const a=String(s||"0:00").split(":").map(Number);return a.length===2?a[0]*60+a[1]:Number(a[0])||0};
 return [...m.values()].sort((a,b)=>{const ap=Number(a.period?.number||a.period)||0,bp=Number(b.period?.number||b.period)||0;if(ap!==bp)return ap-bp;const sa=String(a.sequenceNumber??""),sb=String(b.sequenceNumber??"");if(/^\d+$/.test(sa)&&/^\d+$/.test(sb)){const x=BigInt(sa),y=BigInt(sb);return x<y?-1:x>y?1:0}return sec(b.clock?.displayValue)-sec(a.clock?.displayValue)})
}
export function footballGroups(d,id){const t=arr(d?.boxscore?.players).find(x=>String(x.team?.id)===String(id));return arr(t?.statistics).map(s=>({title:s.text||s.displayName||s.name||"Player stats",labels:arr(s.labels).length?s.labels:arr(s.names),rows:arr(s.athletes).filter(x=>x?.athlete&&arr(x.stats).length)})).filter(s=>s.rows.length)}
export function footballMetrics(d,aid,bid){const f=id=>arr(arr(d?.boxscore?.teams).find(t=>String(t.team?.id)===String(id))?.statistics),a=f(aid),b=f(bid),m=new Map(),first=["totalYards","netPassingYards","rushingYards","firstDowns","thirdDownEff","fourthDownEff","turnovers","fumblesLost","interceptions","totalPenaltiesYards","possessionTime","totalDrives","yardsPerPlay","completionAttempts","sacksYardsLost","redZoneAttempts"];
 for(const x of [...a,...b])if(x?.name)m.set(x.name,x.label||x.displayName||x.name);let value=(x,k)=>x.find(v=>v.name===k)?.displayValue??"—";return [...m].sort((a,b)=>(first.includes(a[0])?first.indexOf(a[0]):99)-(first.includes(b[0])?first.indexOf(b[0]):99)).map(([k,label])=>({k,label,a:value(a,k),b:value(b,k)})).slice(0,16)}
export function driveSituation(d,event){
 const c=competition(d),b=competition(event),s={...(b?.situation||{}),...(d?.situation||{}),...(c?.situation||{})},cur=d?.drives?.current,last=s.lastPlay||arr(cur?.plays).at(-1),end=last?.end||{};
 let distance=null;
 for(const v of [s.yardsToEndzone,end.yardsToEndzone])if(v!==null&&v!==undefined&&v!==""&&Number.isFinite(+v)&&+v>=0&&+v<=100){distance=+v;break}
 let possession=s.possession?.id||cur?.team?.id||last?.team?.id||end?.team?.id||s.possession?.team?.id||s.possession;
 possession=String(possession||"");
 const yardTextCandidates=[s.possessionText,end.yardLineText,s.downDistanceText,s.shortDownDistanceText,cur?.yardLine];
 let yardMatch=null;
 for(const candidate of yardTextCandidates){
  const text=String(candidate||"");
  const match=text.match(/([A-Z]{2,4})\s*(\d{1,2})/i)||text.match(/(?:at\s+)?([A-Z]{2,4})\s*(\d{1,2})/i);
  if(match){yardMatch=match;break}
 }
 let yardLine=null;
 if(yardMatch)yardLine={side:yardMatch[1].toUpperCase(),yard:Number(yardMatch[2])};
 if(distance===null&&yardLine){
  const possessionTeam=[...arr(c?.competitors),...arr(b?.competitors)].find(x=>String(x.team?.id||x?.id)===possession)?.team;
  const posCode=String(possessionTeam?.abbreviation||"").toUpperCase();
  distance=yardLine.side===posCode?(100-yardLine.yard):yardLine.yard;
 }
 if(distance===null&&Number.isFinite(+s.ballOn)&&+s.ballOn>=0&&+s.ballOn<=100)distance=+s.ballOn;
 const down=s.downDistanceText||s.shortDownDistanceText||end.downDistanceText||end.shortDownDistanceText||(end.down&&end.distance?end.down+" & "+end.distance:"");
 const rawDrive=cur?.description||s.lastPlay?.text||end?.text||"";
 const drive=/^(?:null|undefined)$/i.test(String(rawDrive||""))?"":String(rawDrive||"");
 return {possession,distance,yardLine,down:down||"",yard:s.possessionText||end.yardLineText||"",drive,last};
}
export function footballLeaders(d,t){const g=arr(d?.leaders).find(x=>String(x.team?.id)===String(t.team?.id));return arr(g?.leaders||t.leaders).map(x=>({title:x.displayName||x.name||"Leader",entry:arr(x.leaders)[0]})).filter(x=>x.entry?.athlete)}
export const scoringEvents=d=>footballPlays(d).filter(p=>p.scoringPlay===true||p.scoringPlay===1||+p.scoreValue>0&&/touchdown|field goal good|safety|extra point good/i.test(p.type?.text||p.text||""));
