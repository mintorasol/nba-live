import assert from 'node:assert/strict';
import {normalizeFieldDelay,FieldBuffer} from '../dist/broadcast-engine.js';
for(const n of [0,10,30,50,60,127,600])assert.equal(normalizeFieldDelay(String(n),10),n);
assert.equal(normalizeFieldDelay(null,10),10);
assert.equal(normalizeFieldDelay('garbage',10),10);
assert.equal(normalizeFieldDelay(-50),0);
assert.equal(normalizeFieldDelay(900),600);
assert.equal(normalizeFieldDelay('50.4'),50);
for(const sec of [50,60,127]){
 const buffer=new FieldBuffer(sec);
 const initial={key:'start'};
 buffer.reset([initial],initial,0);
 buffer.ingest([{key:'A'},{key:'B'}],1000);
 assert.equal(buffer.current,initial);
 assert.equal(buffer.take(1000+sec*1000-1),null);
 assert.equal(buffer.take(1000+sec*1000).key,'A');
 assert.equal(buffer.take(1000+sec*1000+3500).key,'B');
}
const buffer=new FieldBuffer(60);
buffer.ingest(Array.from({length:80},(_,i)=>({key:'play'+i})),0);
assert.equal(buffer.queue.length,80);
assert.equal(buffer.take(59999),null);
assert.equal(buffer.take(60000).key,'play0');
assert.equal(buffer.take(61300).key,'play1');
const direct=new FieldBuffer(0);
direct.ingest([{key:'A'},{key:'B'}],1000);
assert.equal(direct.take(1000).key,'B');
console.log('Manual field delay bounds, 50/60/custom seconds, order, long queue capacity and direct mode passed.');
