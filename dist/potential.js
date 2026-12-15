import {competition,ordered,state,teamCode,record,etTime} from "./data.js";

// Editorial team-interest priors, NOT collected audience measurements.
// These deliberately stay independent of current wins/losses; actual ESPN
// records, game score/period and scheduled tip-off supply the dynamic inputs.
export const TEAM_APPEAL=Object.freeze({
 ATL:59,BOS:98,BKN:56,CHA:31,CHI:82,CLE:80,DAL:88,DEN:89,DET:51,
 GSW:99,HOU:82,IND:62,LAC:74,LAL:100,MEM:73,MIA:88,MIL:83,MIN:74,
 NOP:44,NYK:97,OKC:88,ORL:53,PHI:85,PHX:79,POR:40,SAC:59,SAS:78,
 TOR:66,UTA:32,WAS:30
});
const RIVALRIES=new Set(["BOS-LAL","BOS-NYK","BOS-PHI","BOS-MIA","BKN-NYK","CHI-DET","CLE-GSW","DAL-HOU","DAL-SAS","GSW-LAL","GSW-SAC","LAC-LAL","LAL-PHX","MIL-PHI"]);
const bounded=(n,lo=0,hi=100)=>Math.max(lo,Math.min(hi,n));
const WIN_RE=/^(\d+)\s*[-–]\s*(\d+)$/;
function winPct(c){let m=String(record(c)).match(WIN_RE);if(!m)return null;let w=Number(m[1]),l=Number(m[2]);return w+l>0?w/(w+l):null}
function primeScore(date){try{let h=Number(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"2-digit",hourCycle:"h23"}).format(new Date(date)));if(!Number.isFinite(h))return 70;return h>=19&&h<=21?100:h===18||h===22?83:h>=15&&h<=17?65:46}catch{return 70}}
function statusText(e,c,a,b){let status=state(c);if(status==="in")return "LIVE "+(a?.score??"–")+"–"+(b?.score??"–");if(status==="post")return "FINAL";return etTime(e.date)}
export function matchPotential(event){
 const c=competition(event),[a,b]=ordered(c),st=state(c),[ac,bc]=[teamCode(a?.team?.abbreviation),teamCode(b?.team?.abbreviation)];
 if(!a?.team||!b?.team)return {score:null,tier:"Unavailable",status:"Unavailable",reason:"Match data unavailable."};
 const status=statusText(event,c,a,b);
 const rawStatus=String(c.status?.type?.description||c.status?.type?.name||"");
 if(st==="post"||/cancel|postpon/i.test(rawStatus))return {score:null,tier:st==="post"?"Completed":"Unavailable",status:/cancel|postpon/i.test(rawStatus)?rawStatus:status,reason:"Not a live opportunity."};
 const ta=TEAM_APPEAL[ac]??55,tb=TEAM_APPEAL[bc]??55;
 // A high-interest team can draw interest even against a smaller opponent.
 const appeal=.72*Math.max(ta,tb)+.28*Math.min(ta,tb);
 const aw=winPct(a),bw=winPct(b),recordsKnown=aw!==null&&bw!==null;
 const avg=recordsKnown?(aw+bw)/2:.5;
 const quality=bounded((avg-.18)/.62*100);
 let balance=recordsKnown?bounded(100-Math.abs(aw-bw)*145):62;
 let context=recordsKnown?"Record matchup":"Records unavailable";
 if(st==="in"){
  let x=Number(a.score),y=Number(b.score);
  if(Number.isFinite(x)&&Number.isFinite(y)){
   const diff=Math.abs(x-y),period=Number(c.status?.period)||1,weight=period>=4?4.0:period===3?3.2:2.3;
   balance=bounded(100-diff*weight);
   context=diff===0?"Tied game":diff+"-point gap";
  }
 }
 const time=primeScore(event.date||c.date),rivalry=RIVALRIES.has([ac,bc].sort().join("-"));
 // Weighted editorial scoring heuristic: not a probability and not YouTube data.
 let score=Math.round(bounded(.58*appeal+.16*quality+.18*balance+.08*time+(rivalry?5:0)+(st==="in"&&balance>=85?2:0),20,98));
 const tier=score>=85?"Top priority":score>=70?"High":score>=55?"Good":"Low";
 const level=score>=85?"top":score>=70?"high":score>=55?"good":"low";
 return {score,tier,level,status,components:{appeal:Math.round(appeal),quality:Math.round(quality),balance:Math.round(balance),time:Math.round(time),rivalry,recordsKnown},reason:(rivalry?"Rivalry · ":"")+context};
}
export function rankedMatches(events){
 return events.map(event=>({event,...matchPotential(event)})).sort((x,y)=>(y.score??-1)-(x.score??-1)||String(x.event.date).localeCompare(String(y.event.date)));
}
