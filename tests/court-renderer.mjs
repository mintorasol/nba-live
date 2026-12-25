import assert from 'node:assert/strict';
import {recentCourtShots,courtProjection,reportedBasketEvent,latestLocatedBasketEvent,shotTrailFrame,shotArcPoint,selectCourtTrace,validCourtPosition,TRACE_LIFETIME_MS,TRACE_PASS_MS} from '../dist/court-renderer.js';
const raw=Array.from({length:30},(_,i)=>({coordinate:{x:25,y:15+i},team:{id:i%2?'home':'away'},scoringPlay:i%2===0}));
const shots=recentCourtShots(raw,'away');
assert.equal(shots.length,24);
assert.equal(shots.filter(s=>s.latest).length,1);
assert.ok(shots.every(s=>s.x>=0&&s.x<=94&&s.y>=0&&s.y<=50));
assert.equal(recentCourtShots([{coordinate:{x:3,y:10},team:{id:'away'}}],'away')[0].x,10);
assert.equal(recentCourtShots([{coordinate:{x:3,y:10},team:{id:'home'}}],'away')[0].x,84);
const project=courtProjection(1100,320);
assert.ok(project(47,25,10)[1]<project(47,25,0)[1]);
assert.ok(project(0,50)[0]<project(0,0)[0]);
assert.ok(project(94,50)[0]>project(94,0)[0]);
console.log('Recent validated locations, mirrored team coordinates, trapezoidal projection and upright baskets passed.');

const made={shootingPlay:true,scoringPlay:true,scoreValue:3,coordinate:{x:25,y:25},team:{id:'away'}};
assert.deepEqual(reportedBasketEvent(made,'away','home','shot1'),{key:'shot1',start:{x:25,y:25},end:{x:5.4,y:25,z:10},made:true,points:3});
assert.equal(reportedBasketEvent({...made,team:{id:'home'}},'away','home','shot2').end.x,88.6);
assert.equal(reportedBasketEvent({...made,scoringPlay:false,scoreValue:0},'away','home','miss').points,null);
assert.equal(reportedBasketEvent({...made,coordinate:{x:-1,y:-1}},'away','home','unlocated').start,null);
assert.equal(reportedBasketEvent({...made,team:{id:'unknown'}},'away','home','unknown'),null);
assert.equal(reportedBasketEvent({...made,shootingPlay:false,scoringPlay:false,scoreValue:0},'away','home','pass'),null);
console.log('Reported shot trace, made/missed, points, no invented pass path, missing location and away/home baskets passed.');

const first={...made,id:'1'},rebound={id:'2',team:{id:'home'},shootingPlay:false},scoreMissing={...made,id:'3',coordinate:null},second={...made,id:'4',team:{id:'home'},coordinate:{x:20,y:15}};
const select=history=>latestLocatedBasketEvent(history,'away','home',p=>p.id);
assert.equal(select([first,rebound,scoreMissing]).key,'1');
assert.equal(select([first,rebound,scoreMissing,second]).key,'4');
assert.equal(select([rebound,scoreMissing]),null);
assert.equal(shotTrailFrame(0).progress,0);
assert.ok(shotTrailFrame(500).moving);
assert.deepEqual(shotTrailFrame(50000),{progress:1,moving:false,visible:false,opacity:0});
assert.deepEqual(shotTrailFrame(0,true),{progress:1,moving:false,visible:true,opacity:1});
const path=select([second]),zero=shotArcPoint(path,0),end=shotArcPoint(path,1),middle=shotArcPoint(path,.5);
assert.deepEqual(zero,[path.start.x,path.start.y,.25]);assert.deepEqual(end,[path.end.x,path.end.y,path.end.z]);assert.ok(middle[2]>Math.max(zero[2],end[2]));
console.log('Persistent last located shot, replacement only by a located shot, trajectory geometry and motion bounds passed');

const miss={...second,id:'5',scoringPlay:false,scoreValue:0},locatedRebound={...rebound,id:'6',type:{text:'Defensive Rebound'},coordinate:{x:12,y:30}};
const choice=(rows,mode)=>selectCourtTrace(rows,mode,'away','home',p=>p.id);
assert.equal(choice([first,miss],'made'),null);
assert.equal(choice([first,miss],'shots').key,'5');
assert.equal(choice([first,locatedRebound],'made').key,'1');
assert.equal(choice([first,locatedRebound],'locations').kind,'location');
assert.equal(choice([first,locatedRebound],'locations').location.x,30);
assert.equal(choice([first,locatedRebound],'off'),null);
assert.equal(validCourtPosition({coordinate:{x:-214748340,y:-214748365}}),false);
assert.equal(TRACE_LIFETIME_MS,3500);
assert.ok(shotTrailFrame(3499).visible);assert.equal(shotTrailFrame(3500).visible,false);
for(let i=0;i<3;i++){
 const start=i*TRACE_PASS_MS;
 assert.ok(shotTrailFrame(start+.01).progress<.001);
 assert.ok(shotTrailFrame(start+TRACE_PASS_MS*.4).progress>.5);
 assert.equal(shotTrailFrame(start+TRACE_PASS_MS*.8).progress,1);
 assert.ok(shotTrailFrame(start+TRACE_PASS_MS*.97).opacity<.3);
}
assert.equal(shotTrailFrame(3500,true).visible,false);
console.log('Three progressive directional sweeps, team-color path, and 3.5-second cutoff passed.');

const {shotCameraFrame}=await import('../dist/court-renderer.js');
const P=courtProjection(1,1);
for(const team of ['away','home'])for(const x of [0,5,25,45,50])for(const y of [0,5,24,47]){
 const event=reportedBasketEvent({...made,team:{id:team},coordinate:{x,y}},'away','home','camera');
 const f=shotCameraFrame(event);
 assert.ok(f.scale>1&&f.scale<=1.52);
 const transformed=point=>point.map((v,i)=>.5+(v-.5)*f.scale+(i?f.ty:f.tx));
 const samples=[P(event.start.x,event.start.y,0),P(event.end.x,event.end.y,0),...Array.from({length:41},(_,i)=>P(...shotArcPoint(event,i/40)))];
 for(const p of samples)assert.ok(transformed(p).every(v=>v>=-1e-8&&v<=1+1e-8),JSON.stringify({x,y,team,f,p,transformed:transformed(p)}));
}
assert.equal(shotCameraFrame({start:null}),null);
console.log('Camera frames reported shot origin, basket and arc across both sides and corner locations.');
