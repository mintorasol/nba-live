import {fetchJson,safeLogo,safePhoto,teamCode,competition,ordered,state,record,dayET,etStartTime,scheduledMatchStart} from "./data.js?v=29";
import {windowDates,windowEvents,windowStatus} from "./window.js?v=29";
import {rankedMatches} from "./potential.js?v=29";
export const LEAGUES=Object.freeze({nba:{label:"NBA",sport:"basketball",path:"basketball/nba"},nfl:{label:"NFL",sport:"football",path:"football/nfl"},ncaaf:{label:"NCAAF",sport:"football",path:"football/college-football"}});
export const leagueKey=v=>Object.hasOwn(LEAGUES,v)?v:"nba",leagueInfo=v=>LEAGUES[leagueKey(v)];
const base="https://site.api.espn.com/apis/site/v2/sports/";
export function loadLeagueBoard(date,league="nba"){const l=leagueInfo(league),p=new URLSearchParams({dates:date.replace(/-/g,""),limit:league==="ncaaf"?"250":"100"});if(league==="ncaaf")p.set("groups","80");return fetchJson(base+l.path+"/scoreboard?"+p,12000)}
export const loadLeagueSummary=(id,l)=>fetchJson(base+leagueInfo(l).path+"/summary?event="+encodeURIComponent(id),10000);
export const leagueCode=(t,l="nba")=>l==="nba"?teamCode(t?.abbreviation):String(t?.abbreviation||"—").toUpperCase();
function validate(v,re){try{const u=new URL(v);return u.protocol==="https:"&&u.hostname==="a.espncdn.com"&&re.test(u.pathname)?u.origin+u.pathname:""}catch{return ""}}
export function leagueLogo(t,l="nba"){if(l==="nba")return safeLogo(t);const re=l==="nfl"?/^\/i\/teamlogos\/nfl\/500(?:-dark)?\/(?:scoreboard\/)?[a-z0-9]+\.png$/i:/^\/i\/teamlogos\/ncaa\/500(?:-dark)?\/(?:scoreboard\/)?\d+\.png$/i;
 const v=[t?.logo,...(Array.isArray(t?.logos)?t.logos.map(x=>x.href):[])].map(x=>validate(x,re)).find(Boolean);if(v)return v;const id=String(t?.id||""),ab=String(t?.abbreviation||"").toLowerCase();return l==="ncaaf"?(/^\d+$/.test(id)?"https://a.espncdn.com/i/teamlogos/ncaa/500/"+id+".png":""):(/^[a-z0-9]+$/.test(ab)?"https://a.espncdn.com/i/teamlogos/nfl/500/"+({was:"wsh",jac:"jax"}[ab]||ab)+".png":"")}
export function leaguePhoto(a,l="nba"){if(l==="nba")return safePhoto(a);const id=String(a?.id||""),p=l==="ncaaf"?"college-football":"nfl";return validate(a?.headshot?.href,new RegExp("^/i/headshots/"+p+"/players/full/\\d{1,12}\\.png$"))||(/^\d{1,12}$/.test(id)?"https://a.espncdn.com/i/headshots/"+p+"/players/full/"+id+".png":"")}
const shift=(date,n)=>{const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
export function scheduleDates(mode,now=Date.now()){if(mode==="active")return windowDates(now);if(mode==="next24")return [dayET(now),shift(dayET(now),1)];return Array.from({length:8},(_,i)=>shift(dayET(now),mode==="results"?i-7:i))}
export function scheduleEvents(boards,mode,now=Date.now()){
 if(mode==="active")return windowEvents(boards,now);
 const set=new Map();for(const b of boards)for(const e of b?.events||[])if(e?.id!=null)set.set(String(e.id),e);
 const end=now+(mode==="next24"?86400000:7*86400000);
 return [...set.values()].filter(e=>{const c=competition(e),[a,b]=ordered(c),s=c?.status?.type,t=mode==="results"?Date.parse(e.date||c?.date||""):scheduledMatchStart(e.date||c?.date||"");if(!a?.team||!b?.team||!Number.isFinite(t)||/cancel|postpon|abandon|suspend/i.test([s?.name,s?.description,s?.detail].join(" ")))return false;return mode==="results"?state(c)==="post"&&t<=now&&t>=now-7*86400000:state(c)==="pre"&&!s?.completed&&t>=now&&t<=end})
}
const NFL={KC:99,DAL:98,SF:94,PHI:93,BAL:88,BUF:91,GB:94,PIT:92,DET:89,NE:88,CHI:84,NYG:84,NYJ:82,LAR:86,LAC:77,SEA:84,MIN:82,HOU:79,CIN:85,MIA:85,LV:80,ATL:69,NO:76,DEN:82,WAS:80,WSH:80,IND:68,JAX:67,TB:79,CLE:73,TEN:60,CAR:60,ARI:63};
const NCAA={ALA:98,UGA:97,OSU:98,MICH:97,TEX:98,ND:96,PSU:91,LSU:93,ORE:90,TENN:90,OU:90,USC:90,FSU:88,MIA:86,CLEM:88,AUB:83,"TA&M":86,TAMU:86,FLA:88,NAVY:79,ARMY:79,NEB:83,WIS:80,IOWA:79,UCLA:82,IND:76,TTU:76,UTAH:78};
const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(b,n));
const rate=t=>{const m=String(record(t)).match(/^(\d+)-(\d+)(?:-(\d+))?$/);if(!m)return null;const w=+m[1],l=+m[2],tie=+(m[3]||0);return w+l+tie?(w+.5*tie)/(w+l+tie):null};
function interest(t,l){let k=leagueCode(t.team,l),rank=Number(t.curatedRank?.current);return l==="nfl"?NFL[k]??67:Math.max(NCAA[k]??55,rank>=1&&rank<=25?92-rank*.9:0)}
function footballRank(e,l){
 const c=competition(e),[a,b]=ordered(c),st=state(c);
 if(st==="post")return {event:e,score:null,tier:"Completed",status:"FINAL "+(a.score??"–")+"–"+(b.score??"–"),reason:"Final result",level:"closed"};
 const ra=rate(a),rb=rate(b),known=ra!==null&&rb!==null,va=interest(a,l),vb=interest(b,l),appeal=.72*Math.max(va,vb)+.28*Math.min(va,vb),quality=known?clamp(((ra+rb)/2-.18)/.65*100):50;
 let balance=known?clamp(100-Math.abs(ra-rb)*130):60,reason=known?"Record matchup":"Records unavailable";
 if(st==="in"&&a.score!=null&&b.score!=null){let gap=Math.abs(+a.score-+b.score);if(Number.isFinite(gap)){balance=clamp(100-gap*(Number(c.status?.period)>=4?4.5:3));reason=gap===0?"Tied game":gap+"-point gap"}}
 const hour=scheduledMatchStart(e.date||c.date);const h=hour!==null?+new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"2-digit",hourCycle:"h23"}).format(new Date(hour)):18,time=h>=19&&h<=22?100:h>=12&&h<=18?85:60;
 const score=Math.round(clamp(.58*appeal+.16*quality+.18*balance+.08*time+(st==="in"&&balance>=85?2:0),20,98));
 return {event:e,score,tier:score>=85?"Top priority":score>=70?"High":score>=55?"Good":"Low",level:score>=85?"top":score>=70?"high":score>=55?"good":"low",status:st==="in"?"LIVE "+(a.score??"–")+"–"+(b.score??"–"):etStartTime(e.date),reason,components:{appeal:Math.round(appeal),quality:Math.round(quality),balance:Math.round(balance),time,recordsKnown:known}}
}
// Display dates in Morocco; ESPN queries and the US prime-time ranking stay on Eastern time.
const casablancaDtf=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Casablanca",weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",hour12:true,timeZoneName:"short"});
const islamicMonthDtf=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura",{timeZone:"UTC",month:"long"});
export function casablancaTime(value){
 const d=new Date(value);
 if(value==null||!Number.isFinite(d.getTime()))return "Time unavailable";
 const parts=casablancaDtf.formatToParts(d),zone=parts.find(x=>x.type==="timeZoneName")?.value||"";
 const moroccoOnUtcOffset=/^(?:WET|GMT|UTC)$/i.test(zone)&&islamicMonthDtf.format(d)!=="Ramadan";
 const displayDate=moroccoOnUtcOffset?new Date(d.getTime()+3600000):d;
 const p=Object.fromEntries(casablancaDtf.formatToParts(displayDate).map(({type,value})=>[type,value]));
 return p.weekday+" "+p.day+" "+p.month+" · "+p.hour+":"+p.minute+" "+p.dayPeriod.toUpperCase();
}
export function casablancaStartTime(value){const start=scheduledMatchStart(value);return start===null?"Time unavailable":casablancaTime(start)}
export function rankLeague(events,l,mode,now=Date.now()){let items=l==="nba"?rankedMatches(events):events.map(e=>footballRank(e,l));return items.map(x=>{const c=competition(x.event),start=x.event.date||c?.date,localTime=mode==="results"?casablancaTime(start):casablancaStartTime(start);if(mode==="active")return {...x,localTime,status:windowStatus(x.event,now)||(state(c)==="pre"?localTime:x.status)};if(mode==="results"){const[a,b]=ordered(c);return {...x,localTime,status:"FINAL "+(a.score??"–")+"–"+(b.score??"–"),reason:localTime}}return {...x,localTime,status:localTime}}).sort((a,b)=>mode==="results"?Date.parse(b.event.date)-Date.parse(a.event.date):(b.score??-1)-(a.score??-1)||Date.parse(a.event.date)-Date.parse(b.event.date))}
