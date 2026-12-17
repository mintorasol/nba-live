import {competition,dayET,ordered,state,scheduledMatchStart,MATCH_START_OFFSET_MS} from "./data.js?v=29";

export const WINDOW_MS=5*60*60*1000;
// Give an overdue, not-yet-started game a short grace period for provider lag.
export const START_GRACE_MS=30*60*1000;
function previousDay(date){
  const d=new Date(date+"T12:00:00Z");
  d.setUTCDate(d.getUTCDate()-1);
  return d.toISOString().slice(0,10);
}
export function windowDates(now=Date.now()){
  const today=dayET(now);
  return [...new Set([previousDay(today),today,dayET(now+WINDOW_MS+MATCH_START_OFFSET_MS)])];
}
export function eventDate(event){
  const time=Date.parse(event?.date||competition(event)?.date||"");
  return Number.isFinite(time)?dayET(time):dayET();
}
export function eventWindow(event,now=Date.now()){
  const c=competition(event),[a,b]=ordered(c);
  if(!a?.team||!b?.team)return null;
  const status=c.status?.type,st=state(c);
  if(status?.completed||st==="post"||/cancel|postpon|suspend|abandon/i.test([status?.name,status?.description,status?.detail].join(" ")))return null;
  if(st==="in")return "live";
  if(st!=="pre")return null;
  const start=scheduledMatchStart(event.date||c.date||"");
  if(start===null)return null;
  const remaining=start-now;
  return remaining>=-START_GRACE_MS&&remaining<=WINDOW_MS?"upcoming":null;
}
export function windowEvents(boards,now=Date.now()){
  const games=new Map();
  for(const board of boards)for(const event of board?.events||[]){
    if(event?.id!=null)games.set(String(event.id),event);
  }
  return [...games.values()].filter(e=>eventWindow(e,now));
}
export function startsIn(event,now=Date.now()){
  const start=scheduledMatchStart(event.date||competition(event)?.date||"");
  if(start===null)return "Time unavailable";
  const mins=Math.ceil((start-now)/60000);
  if(mins<=0)return "Awaiting tip-off";
  if(mins<60)return "Starts in "+mins+"m";
  const h=Math.floor(mins/60),m=mins%60;
  return "Starts in "+h+"h"+(m?" "+m+"m":"");
}
export function windowStatus(event,now=Date.now()){
  return eventWindow(event,now)==="upcoming"?startsIn(event,now):null;
}
