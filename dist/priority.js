// Dashboard-only countdown and sorting; neither affects the broadcast or score.
import {competition,state} from "./data.js";
export function scheduledStart(event){
 const t=Date.parse(event?.date||competition(event)?.date||"");
 return Number.isFinite(t)?t:null;
}
export function countdownText(start,now=Date.now()){
 if(start===null||start===""||!Number.isFinite(Number(start)))return "Time unavailable";
 const remaining=Math.ceil((Number(start)-now)/1000);
 if(remaining<=0)return "Awaiting start";
 const days=Math.floor(remaining/86400),hours=Math.floor(remaining%86400/3600),minutes=Math.floor(remaining%3600/60),seconds=remaining%60;
 const clock=[hours,minutes,seconds].map(n=>String(n).padStart(2,"0")).join(":");
 return "In "+(days?days+"d ":"")+clock;
}
const priority=(a,b)=>(b.score??-1)-(a.score??-1);
const earliest=(a,b)=>(scheduledStart(a.event)??Infinity)-(scheduledStart(b.event)??Infinity);
const isLive=x=>state(competition(x.event))==="in";
export function sortPriorities(items,mode,sortBy="soonest"){
 return [...items].sort((a,b)=>{
  if(mode==="results")return -earliest(a,b);
  if(sortBy==="score")return priority(a,b)||earliest(a,b);
  if(isLive(a)!==isLive(b))return isLive(a)?-1:1;
  if(isLive(a))return priority(a,b)||earliest(a,b);
  return earliest(a,b)||priority(a,b);
 });
}
