import assert from 'node:assert/strict';
import {formatMoroccoTime,setMoroccoOffset,offsetLabel,DashboardClock,serverInstant,getMoroccoOffset} from '../dist/dashboard-clock.js';
import {countdownText} from '../dist/priority.js';
const now=Date.parse('2026-12-24T00:40:00Z'),first=Date.parse('2026-12-24T00:00:00Z'),next=Date.parse('2026-12-24T00:30:00Z'),later=Date.parse('2026-12-24T01:00:00Z');
assert.equal(getMoroccoOffset(),'auto');const auto=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Casablanca',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(now));assert.ok(formatMoroccoTime(now).endsWith(auto));
setMoroccoOffset(0);assert.equal(formatMoroccoTime(now),'Thu 24 Dec · 00:40');assert.equal(formatMoroccoTime(first),'Thu 24 Dec · 00:00');assert.equal(offsetLabel(now),'UTC+0');assert.equal(countdownText(first,now),'Awaiting start');assert.equal(countdownText(next,now),'Awaiting start');assert.equal(countdownText(later,now),'In 00:20:00');
setMoroccoOffset(60);assert.equal(formatMoroccoTime(first),'Thu 24 Dec · 01:00');assert.equal(countdownText(later,now),'In 00:20:00');setMoroccoOffset('auto');
assert.equal(serverInstant('Thu, 24 Dec 2026 00:40:00 GMT',100,10),null);
let mono=0;const clock=new DashboardClock({wall:()=>now-3600000,mono:()=>mono,fetcher:async(u)=>{assert.match(u,/api\/time\?clock=/);mono+=100;return {ok:true,headers:{get:k=>k==='content-type'?'application/json':null},json:async()=>({source:'flagged-out-server-clock-v1',epochMs:now})}}});
await clock.sync('/index.html',true);assert.equal(clock.synced,true);assert.equal(clock.source,'server');assert.equal(clock.now(),now+50);assert.equal(countdownText(later,clock.now()),'In 00:20:00');mono+=5000;assert.equal(clock.now(),now+5050);
let attempts=[];const http=new DashboardClock({wall:()=>now-3600000,mono:()=>mono,fetcher:async(u,o)=>{attempts.push(o.method);mono+=100;return {ok:o.method==='GET'&&!u.includes('/api/'),headers:{get:k=>k==='date'?'Thu, 24 Dec 2026 00:40:00 GMT':null}}}});
await http.sync('/index.html',true);assert.equal(http.source,'http');assert.deepEqual(attempts,['GET','HEAD','GET']);
console.log('Casablanca formatting, manual offset, 60-minute device error, Vercel clock and HTTP fallback passed.');

// Broadcast countdown agrees with the dashboard under device skew.
const {broadcastCountdown,previewInstant}=await import('../dist/dashboard-clock.js');
const kickoff=Date.parse('2026-12-27T20:30:00Z');
const realNow=Date.parse('2026-12-27T20:05:00Z');
assert.equal(broadcastCountdown(kickoff,realNow-3600000),'1:25:00');
assert.equal(broadcastCountdown(kickoff,realNow),'25:00');
assert.equal(countdownText(kickoff,realNow),'In 00:25:00');
assert.equal(broadcastCountdown(kickoff,kickoff),'Awaiting start');
assert.equal(broadcastCountdown(null,realNow),'Scheduled');
assert.equal(previewInstant({flaggedOutSynchronizedNow:()=>realNow}),realNow);
assert.equal(previewInstant({flaggedOutSynchronizedNow:()=>null}),null);
assert.equal(previewInstant({get flaggedOutSynchronizedNow(){throw new Error('cross-origin')}}),null);
assert.equal(broadcastCountdown(later,clock.now()),'19:55');
assert.equal(broadcastCountdown(later,http.now()),'20:00');
console.log('Broadcast countdown, preview clock, independent HTTP fallback and one-hour skew regression passed.');
