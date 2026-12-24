import assert from 'node:assert/strict';
import {standingsGroups,standingsPages,leaderCategory,metricGroups,visualStyle,reconcileOrder} from '../dist/pregame-editorial.js';
import {pregamePlan} from '../dist/scene-plan.js';
import {courtProjection,shotCameraFrame,shotArcPoint,reportedBasketEvent} from '../dist/court-renderer.js';
const team=n=>({team:{id:String(n)},stats:[]});
const group=(name,start,count)=>({name,standings:{entries:Array.from({length:count},(_,i)=>team(start+i))}});
const fixture={children:[{name:'Eastern Conference',children:[group('Atlantic',1,5),group('Central',6,5),group('Southeast',11,5)]},{name:'Western Conference',children:[group('Pacific',16,5),group('Northwest',21,5),group('Southwest',26,5)]}]};
const groups=standingsGroups(fixture);
assert.equal(groups.length,6);const pages=standingsPages(groups,'nba',x=>x,true);
assert.equal(pages.filter(x=>x.title.includes('overall')).reduce((n,x)=>n+x.rows.length,0),30);
assert.equal(pages.filter(x=>x.title.includes('Eastern Conference')).reduce((n,x)=>n+x.rows.length,0),15);
assert.equal(pages.filter(x=>x.title.includes('Western Conference')).reduce((n,x)=>n+x.rows.length,0),15);
assert.ok(pages.every(p=>p.rows.length<=16));
const plan=pregamePlan([...pages,{id:'matchup'}],'nba:test',0);
const pp=plan.filter(x=>x.title?.includes('overall'));assert.deepEqual(pp.map(x=>x.order),[0,1]);assert.equal(plan.indexOf(pp[1]),plan.indexOf(pp[0])+1);
assert.equal(standingsPages([],'ncaaf',x=>x).length,0);
assert.equal(standingsPages([group('X',1,4)].map(g=>({title:g.name,rows:g.standings.entries})),'nba',x=>x)[0].title,'Reported standings · available teams');
assert.equal(leaderCategory('Passing Touchdowns',true),'passing touchdowns');assert.equal(leaderCategory('Steals Per Game',false),'Steals');
assert.deepEqual(reconcileOrder([{key:'2'},{key:'1'}],[{key:'1'},{key:'2'},{key:'3'}]).map(s=>s.key),['2','1','3']);
assert.ok(metricGroups([{label:'Points per Game'},{label:'Field Goal %'}],false).some(x=>x.id==='attack'));
assert.ok(new Set(Array.from({length:12},(_,i)=>visualStyle('nba:1','scene-'+i,0,i).look)).size>2);
const event=reportedBasketEvent({shootingPlay:true,scoringPlay:true,scoreValue:3,coordinate:{x:25,y:25},team:{id:'a'}},'a','b','shot');
for(const camera of ['sideline','high','overhead']){
 const P=courtProjection(1,1,camera),f=shotCameraFrame(event,camera);
 assert.ok(P(47,25,10)[1]<P(47,25,0)[1]);assert.ok(f.scale>=1&&f.scale<=1.52);
 for(let i=0;i<=40;i++){const p=P(...shotArcPoint(event,i/40)).map((x,j)=>.5+(x-.5)*f.scale+(j?f.ty:f.tx));assert.ok(p.every(x=>x>=-.001&&x<=1.001));}
}
assert.notDeepEqual(courtProjection(1,1,'overhead')(0,0),courtProjection(1,1,'sideline')(0,0));
console.log('Standings deduplication, full conference pagination, ordered pages, leader categories, scene refresh reconciliation and all three camera angles passed.');
