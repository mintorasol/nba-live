import assert from 'node:assert/strict';
import {breakLeaders,breakFeature,breakReason,breakLayout} from '../dist/break-show.js';
import {statusPhase} from '../dist/broadcast-engine.js';
const athlete=(id,displayName)=>({id,displayName});
const nba={boxscore:{players:[{team:{id:'a'},statistics:[{labels:['PTS','REB','AST'],athletes:[{athlete:athlete('1','A'),stats:['9','2','3']},{athlete:athlete('2','B'),stats:['3','8','0']},{athlete:athlete('3','DNP'),stats:['99','99','99'],didNotPlay:true}]}]}]}};
const rows=breakLeaders(nba,'a');assert.deepEqual(rows.map(r=>[r.category,r.athlete.id,r.value]),[['Points','1','9'],['Rebounds','2','8'],['Assists','1','3']]);
assert.notEqual(breakFeature(rows,[],'match',0).athlete.id,breakFeature(rows,[],'match',1).athlete.id);
const fb={boxscore:{players:[{team:{id:'b'},statistics:[{name:'passing',labels:['C/ATT','YDS','TD','INT'],athletes:[{athlete:athlete('4','QB'),stats:['3/5','60','1','0']}]},{name:'rushing',labels:['CAR','YDS','TD'],athletes:[{athlete:athlete('5','RB'),stats:['2','-1','0']}]},{name:'receiving',labels:['REC','YDS','TD'],athletes:[{athlete:athlete('6','WR'),stats:['2','35','1']}]}]}]}};
assert.deepEqual(breakLeaders(fb,'b',true).map(z=>z.value),['60','-1','35']);
assert.deepEqual(breakLeaders({leaders:[{team:{id:'a'},leaders:[]}]},'a'),[]);
assert.equal(breakFeature([],[],'match'),null);
const c={status:{type:{state:'in',name:'STATUS_IN_PROGRESS'},period:1,displayClock:'5:30'}},p={type:{text:'Official Timeout'},period:{number:1},clock:{displayValue:'5:30'}};
assert.equal(statusPhase(c,p),'timeout');assert.equal(breakReason(c,p),'Official timeout');assert.equal(statusPhase(c,{...p,type:{text:'Jump Shot'}}),'live');
assert.equal(statusPhase({...c,status:{...c.status,displayClock:'5:20'}},p),'live');
console.log('Verified current-game leaders, missing data, both sport categories, rotating feature players and automatic live return');

assert.equal(new Set([0,1,2].map(i=>breakLayout('match',i))).size,3);
assert.equal(breakLayout('match',0),breakLayout('match',3));
