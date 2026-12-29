import {TRACE_LIFETIME_MS} from './court-renderer.js?v=3.9';
// Ordered replay queue; each released play shares its score and data.
export const MAX_FIELD_DELAY_SECONDS=600;
export function normalizeFieldDelay(value,fallback=0){
 if(value==null||String(value).trim()==='')return fallback;
 const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(MAX_FIELD_DELAY_SECONDS,Math.round(n))):fallback
}
export class FieldBuffer {
 constructor(delay=0,orderedReplay=false){this.orderedReplay=orderedReplay;this.delay=normalizeFieldDelay(delay)*1000;this.queue=[];this.seen=new Set();this.current=null;this.readyAt=0}
 reset(history,snapshot,now=Date.now()){this.seen=new Set(history.map(x=>x.key).filter(Boolean));this.queue=[];this.current=snapshot;this.readyAt=now;return snapshot}
 ingest(history,now=Date.now()){
  for(const x of history){if(!x.key||this.seen.has(x.key))continue;this.seen.add(x.key);this.queue.push({...x,releaseAt:now+this.delay})}
  // Longer selected delays need a larger queue; preserve received play order.
  const capacity=Math.max(this.orderedReplay?128:24,Math.ceil(this.delay/1000*3)+24);
  if(this.queue.length>capacity)this.queue=this.queue.slice(-capacity)
 }
 take(now=Date.now()){
  if(!this.queue.length||this.queue[0].releaseAt>now||((this.delay>0||this.orderedReplay)&&now<this.readyAt))return null;
  const direct=this.delay===0&&!this.orderedReplay;this.current=direct?this.queue.pop():this.queue.shift();if(direct)this.queue.length=0;this.readyAt=now+(this.orderedReplay?(allowedShot(this.current.play)?TRACE_LIFETIME_MS:this.current.play?.scoringPlay?3100:this.queue.length>6?800:this.queue.length>2?1250:2000):(this.queue.length>6?1300:this.queue.length>2?2200:3500));return this.current
 }
}
export const allowedShot=p=>p?.shootingPlay===true&&Number.isFinite(p.coordinate?.x)&&Number.isFinite(p.coordinate?.y)&&p.coordinate.x>=0&&p.coordinate.x<=50&&p.coordinate.y>=0&&p.coordinate.y<=47;
export const timeoutPlay=p=>/\b(?:full |official |media |team |tv |charged |short |30-second )?timeout\b/i.test(p?.type?.text||p?.shortDescription||'')&&!/timeout remaining|timeout called after/i.test(p?.type?.text||'');
export const statusPhase=(c,p,league="nba")=>{const t=c?.status?.type||{},n=t.name||'',desc=t.description||''; if(t.state==='post')return 'final';if(league==='ncaam'&&(/END_OF_(?:1ST|FIRST)_HALF/i.test(n)||/end of (?:1st|first) half/i.test(desc)))return 'half';if(/HALFTIME|END_OF_(?:2ND|SECOND)_QUARTER/i.test(n)||/halftime/i.test(desc))return 'half';if(t.state!=='in')return 'pre';if(/TIMEOUT|END_OF_(?:1ST|3RD|FIRST|THIRD)_QUARTER/i.test(n)||/\btimeout\b/i.test(desc))return 'timeout';if(timeoutPlay(p)){const current=String(c?.status?.displayClock||''),reported=String(p?.clock?.displayValue||'');if(current===reported&&current&&Number(c?.status?.period)===Number(p?.period?.number))return 'timeout'}return 'live'};
export const tickerPx={slow:50,normal:80,fast:110};
