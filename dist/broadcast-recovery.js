// Broadcast-only resilience. Never invent score, clock, play or location.
import {competitionScore,playScore} from './replay-sync.js';
const rank={pre:0,in:1,post:2};
const seconds=c=>{const m=String(c?.status?.displayClock??'').match(/^(\d+):(\d{2})(?:\.\d+)?$/);return m?Number(m[1])*60+Number(m[2]):null};
export function comparePosition(a,b){
 if(!a||!b)return a?1:b?-1:0;
 const p=(rank[a.status?.type?.state]??0)-(rank[b.status?.type?.state]??0);if(p)return p;
 const n=(Number(a.status?.period)||0)-(Number(b.status?.period)||0);if(n)return n;
 const x=seconds(a),y=seconds(b);return x!==null&&y!==null?y-x:0;
}
export function playAfterRecovery(play,floor){
 if(!floor)return true;
 const p={status:{type:{state:'in'},period:play?.period?.number??play?._observedPeriod,displayClock:play?.clock?.displayValue??play?._observedClock}};
 const pos=comparePosition(p,floor);if(pos)return pos>0;
 const pair=playScore(play),official=competitionScore(floor);
 return !!pair&&!!official&&pair[0]+pair[1]>official[0]+official[1];
}
// Keep first receipt time for each official snapshot; changing game clocks must
// not indefinitely reset the grace period or push the chosen buffer into future.
export class GapRecovery {
 constructor(grace=30000){this.grace=grace;this.clear()}
 clear(){this.since=null;this.items=[];this.fingerprint=''}
 observe(candidate,now,delay){
  if(this.since===null)this.since=now;
  if(candidate.fingerprint===this.fingerprint)return;
  this.fingerprint=candidate.fingerprint;
  this.items.push({...candidate,releaseAt:now+delay});
  if(this.items.length>300)this.items.shift();
 }
 take(now,buffer,current){
  if(this.since===null||now-this.since<this.grace||buffer.queue.length||now<buffer.readyAt)return null;
  const eligible=this.items.filter(x=>x.releaseAt<=now),next=eligible.at(-1);
  if(!next)return null;
  this.items=this.items.filter(x=>x.releaseAt>now);
  return comparePosition(next.view.c,current)>=0?next:null;
 }
}
// A hung request cannot keep the loop busy forever. Ignore late results after
// the deadline. One in-flight operation per endpoint, with independent retry.
export function deadline(task,ms,timers=globalThis){
 let timer;
 return Promise.race([Promise.resolve().then(task),new Promise((_,reject)=>{timer=timers.setTimeout(()=>reject(Error('Feed request timed out')),ms)})]).finally(()=>timers.clearTimeout(timer));
}
export class FeedPoll {
 constructor({load,accept,fail,interval,timeout=18000,timers=globalThis,now=Date.now}){
  Object.assign(this,{load,accept,fail,interval,timeout,timers,now});this.running=false;this.timer=null;this.lastSuccess=null;this.started=false;
 }
 start(){this.started=true;return this.run()}
 wake(){if(!this.started||this.running)return;this.timers.clearTimeout(this.timer);this.timer=null;return this.run()}
 async run(){
  if(this.running||!this.started)return;
  this.running=true;this.timers.clearTimeout(this.timer);this.timer=null;
  try{const value=await deadline(this.load,this.timeout,this.timers);this.accept(value);this.lastSuccess=this.now()}
  catch(e){try{this.fail(e)}catch(err){console.warn('Feed status update:',err)}}
  finally{this.running=false;if(this.started)this.timer=this.timers.setTimeout(()=>this.run(),this.interval())}
 }
 stop(){this.started=false;this.timers.clearTimeout(this.timer);this.timer=null}
}
