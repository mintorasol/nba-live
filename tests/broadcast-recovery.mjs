import assert from 'node:assert/strict';
import {GapRecovery,FeedPoll,deadline,comparePosition,playAfterRecovery} from '../dist/broadcast-recovery.js';
import {FieldBuffer} from '../dist/broadcast-engine.js';
const comp=(period,clock,a,b,state='in')=>({status:{period,displayClock:clock,type:{state}},competitors:[{homeAway:'away',score:a},{homeAway:'home',score:b}]});
const q2=comp(2,'1:12',45,40),q3=comp(3,'11:30',50,40),final=comp(4,'0:00',99,90,'post');
const make=(co,fingerprint)=>({fingerprint,view:{c:co},snap:{key:'last'},keys:[]});
for(const delay of [0,60,600]){
 const r=new GapRecovery(),b=new FieldBuffer(delay,true);
 r.observe(make(q3,'q3'),1000,b.delay);
 // An unchanged response must not move the first observation time.
 r.observe(make(q3,'q3'),25000,b.delay);
 const due=1000+Math.max(30000,b.delay);
 assert.equal(r.take(due-1,b,q2),null);
 assert.equal(r.take(due,b,q2).view.c,q3);
 assert.equal(r.take(due+1000,b,q3),null);
}
const r=new GapRecovery(),b=new FieldBuffer(0,true);
r.observe(make(q3,'q3'),0,0);r.observe(make(final,'final'),10000,0);
b.ingest([{key:'play'}],10000);assert.equal(r.take(30000,b,q2),null);
b.take(30000);assert.equal(r.take(30001,b,q2),null);
assert.equal(r.take(40000,b,q2).view.c,final);
assert.equal(comparePosition(q2,q3)<0,true);
assert.equal(playAfterRecovery({period:{number:2},clock:{displayValue:'0:01'},awayScore:48,homeScore:40},q3),false);
assert.equal(playAfterRecovery({period:{number:3},clock:{displayValue:'11:30'},awayScore:48,homeScore:40},q3),false);
assert.equal(playAfterRecovery({period:{number:3},clock:{displayValue:'11:20'},awayScore:52,homeScore:40},q3),true);
r.clear();r.observe(make(q2,'old'),0,0);assert.equal(r.take(30000,b,q3),null);
await assert.rejects(deadline(()=>new Promise(()=>{}),8),/timed out/);
let attempts=0,accepted=[],failures=[],finishLate;
const poll=new FeedPoll({timeout:10,interval:()=>5,load:()=>++attempts===1?new Promise(resolve=>{finishLate=resolve}):Promise.resolve('recovered'),accept:v=>{accepted.push(v);poll.stop()},fail:e=>failures.push(e.message)});
await poll.start();assert.equal(failures.length,1);
await new Promise(resolve=>setTimeout(resolve,40));finishLate('stale');await Promise.resolve();
assert.deepEqual(accepted,['recovered']);assert.equal(attempts,2);assert.equal(poll.running,false);
console.log('Stalled Q2, missing play feed, final, 0/60/600 second delays, queue drain, late plays and hung request recovery passed.');
