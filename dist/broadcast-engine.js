// Independent visual replay queue. The authoritative scoreboard is never delayed.
export class FieldBuffer {
 constructor(delay=0){this.delay=Math.max(0,delay)*1000;this.queue=[];this.seen=new Set();this.current=null;this.readyAt=0}
 reset(history,snapshot,now=Date.now()){this.seen=new Set(history.map(x=>x.key).filter(Boolean));this.queue=[];this.current=snapshot;this.readyAt=now;return snapshot}
 ingest(history,now=Date.now()){
  for(const x of history){if(!x.key||this.seen.has(x.key))continue;this.seen.add(x.key);this.queue.push({...x,releaseAt:now+this.delay})}
  // Preserve order, with a bounded visual backlog to avoid minutes of stale field.
  if(this.queue.length>24)this.queue=this.queue.slice(-24)
 }
 take(now=Date.now()){
  if(!this.queue.length||this.queue[0].releaseAt>now||(this.delay>0&&now<this.readyAt))return null;
  this.current=this.delay===0?this.queue.pop():this.queue.shift();if(this.delay===0)this.queue.length=0;this.readyAt=now+(this.queue.length>6?1300:this.queue.length>2?2200:3500);return this.current
 }
}
export const allowedShot=p=>p?.shootingPlay===true&&Number.isFinite(p.coordinate?.x)&&Number.isFinite(p.coordinate?.y)&&p.coordinate.x>=0&&p.coordinate.x<=50&&p.coordinate.y>=0&&p.coordinate.y<=47;
export const timeoutPlay=p=>/\b(?:full |official |media |team |tv |charged |short |30-second )?timeout\b/i.test(p?.type?.text||p?.shortDescription||'')&&!/timeout remaining|timeout called after/i.test(p?.type?.text||'');
export const statusPhase=(c,p)=>{const t=c?.status?.type||{},n=t.name||'',desc=t.description||''; if(t.state==='post')return 'final';if(/HALFTIME|END_OF_(?:2ND|SECOND)_QUARTER/i.test(n)||/halftime/i.test(desc))return 'half';if(t.state!=='in')return 'pre';if(/TIMEOUT|END_OF_(?:1ST|3RD|FIRST|THIRD)_QUARTER/i.test(n)||/\btimeout\b/i.test(desc))return 'timeout';if(timeoutPlay(p)){const current=String(c?.status?.displayClock||''),reported=String(p?.clock?.displayValue||'');if(current===reported&&current&&Number(c?.status?.period)===Number(p?.period?.number))return 'timeout'}return 'live'};
export const tickerPx={slow:50,normal:80,fast:110};
