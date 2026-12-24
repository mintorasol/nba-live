// Dashboard presentation is independent from the UTC game instant.
// The preferred offset is explicitly chosen by the operator, not inferred from
// a stale timezone database. A same-origin server Date is used if available.
export const DEFAULT_MOROCCO_OFFSET=60;
let offset=DEFAULT_MOROCCO_OFFSET;
export function setMoroccoOffset(value){offset=String(value)==='0'?0:60;return offset}
export const getMoroccoOffset=()=>offset;
export const offsetLabel=()=>offset===60?'UTC+1':'UTC+0';
const dateFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function formatMoroccoTime(value,minutes=offset){
 const t=value==null?NaN:new Date(value).getTime();
 if(!Number.isFinite(t))return 'Time unavailable';
 const p=Object.fromEntries(dateFmt.formatToParts(new Date(t+minutes*60000)).map(({type,value})=>[type,value]));
 return p.weekday+' '+p.day+' '+p.month+' · '+p.hour+':'+p.minute;
}
export function serverInstant(header,rtt,age=0){
 const date=Date.parse(header||'');
 if(!Number.isFinite(date)||!Number.isFinite(rtt)||rtt<0||rtt>5000||age>0)return null;
 // HTTP Date has second precision. Use the middle of the second and estimate
 // half the observed round-trip latency.
 return date+500+rtt/2;
}
export class DashboardClock{
 constructor({wall=()=>Date.now(),mono=()=>performance.now(),fetcher=(u,o)=>fetch(u,o)}={}){
  this.wall=wall;this.mono=mono;this.fetcher=fetcher;this.anchor=null;this.pending=null;this.lastAttempt=-Infinity;
 }
 now(){return this.anchor?this.anchor.utc+(this.mono()-this.anchor.mono):this.wall()}
 get synced(){return !!this.anchor}
 sync(url,force=false){
  if(this.pending)return this.pending;
  if(!force&&this.mono()-this.lastAttempt<5*60000)return Promise.resolve(this.synced);
  this.lastAttempt=this.mono();
  this.pending=(async()=>{
   try{
    const start=this.mono(),res=await this.fetcher(url,{method:'HEAD',cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(2500)}),end=this.mono();
    if(!res.ok)return this.synced;
    const utc=serverInstant(res.headers.get('date'),end-start,Number(res.headers.get('age')||0));
    // An unexpectedly ancient response may be stale instead of a valid clock.
    if(utc!==null&&Math.abs(utc-this.wall())<86400000)this.anchor={utc,mono:end};
   }catch{}return this.synced;
  })().finally(()=>{this.pending=null});
  return this.pending;
 }
}
