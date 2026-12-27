export const DEFAULT_MOROCCO_OFFSET='auto';
let offset=DEFAULT_MOROCCO_OFFSET;
export function setMoroccoOffset(value){const v=String(value);offset=v==='0'||v==='60'?v:'auto';return offset}
export const getMoroccoOffset=()=>offset;
const opts={weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
const utcFmt=new Intl.DateTimeFormat('en-GB',{...opts,timeZone:'UTC'}),maFmt=new Intl.DateTimeFormat('en-GB',{...opts,timeZone:'Africa/Casablanca'}),zoneFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Casablanca',timeZoneName:'shortOffset'});
export function offsetLabel(value=Date.now(),mode=offset){if(String(mode)==='0')return 'UTC+0';if(String(mode)==='60')return 'UTC+1';const z=zoneFmt.formatToParts(new Date(value)).find(p=>p.type==='timeZoneName')?.value||'GMT';return z==='GMT'||z==='UTC'?'UTC+0':z.replace('GMT','UTC').replace('−','-')}
export function formatMoroccoTime(value,mode=offset){const t=value==null?NaN:new Date(value).getTime();if(!Number.isFinite(t))return 'Time unavailable';const v=String(mode),auto=v!=='0'&&v!=='60',p=Object.fromEntries((auto?maFmt:utcFmt).formatToParts(new Date(t+(auto?0:Number(v)*60000))).map(({type,value})=>[type,value]));return p.weekday+' '+p.day+' '+p.month+' · '+p.hour+':'+p.minute}
export function serverInstant(header,rtt,age=0){const d=Date.parse(header||'');if(!Number.isFinite(d)||!Number.isFinite(rtt)||rtt<0||rtt>5000||!Number.isFinite(age)||age<0||age>5)return null;return d+age*1000+500+rtt/2}
function fresh(url){return url+(url.includes('?')?'&':'?')+'clock='+Date.now()+'-'+Math.random().toString(36).slice(2)}
function plausible(t,wall){return Number.isFinite(t)&&t>0&&Math.abs(t-wall)<7*86400000}
export class DashboardClock{
 constructor({wall=()=>Date.now(),mono=()=>performance.now(),fetcher=(u,o)=>fetch(u,o)}={}){this.wall=wall;this.mono=mono;this.fetcher=fetcher;this.anchor=null;this.pending=null;this.lastAttempt=-Infinity;this.source=null}
 now(){return this.anchor?this.anchor.utc+(this.mono()-this.anchor.mono):this.wall()}
 get synced(){return !!this.anchor}
 get drift(){return this.now()-this.wall()}
 async request(url,method,json=false){const start=this.mono(),r=await this.fetcher(fresh(url),{method,cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(2500)});if(!r.ok)return false;let utc,end;
 if(json){if(!String(r.headers.get('content-type')||'').includes('application/json'))return false;const d=await r.json();end=this.mono();const rtt=end-start;if(d?.source!=='flagged-out-server-clock-v1'||!Number.isFinite(d.epochMs)||rtt<0||rtt>5000||Number(r.headers.get('age')||0)>0)return false;utc=d.epochMs+rtt/2}
 else{end=this.mono();utc=serverInstant(r.headers.get('date'),end-start,Number(r.headers.get('age')||0))}
 if(!plausible(utc,this.wall()))return false;this.anchor={utc,mono:end};this.source=json?'server':'http';return true}
 sync(url,force=false,apiUrl='/api/time'){if(this.pending)return this.pending;if(!force&&this.mono()-this.lastAttempt<(this.synced?300000:30000))return Promise.resolve(this.synced);this.lastAttempt=this.mono();this.pending=(async()=>{if(apiUrl){try{if(await this.request(apiUrl,'GET',true))return true}catch{}}for(const method of ['HEAD','GET'])try{if(await this.request(url,method))return true}catch{}return this.synced})().finally(()=>{this.pending=null});return this.pending}
}

// Absolute UTC duration: timezone preferences never shift countdowns.
export function broadcastCountdown(start,now){
 if(start===null||!Number.isFinite(start))return 'Scheduled';
 const seconds=Math.ceil((start-now)/1000);
 if(seconds<=0)return 'Awaiting start';
 const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;
 return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
// Same-origin preview may borrow the parent's synchronized clock;
// standalone broadcasts (including OBS) synchronize independently.
export function previewInstant(host){
 try{const t=host?.flaggedOutSynchronizedNow?.();return Number.isFinite(t)?t:null}catch{return null}
}
