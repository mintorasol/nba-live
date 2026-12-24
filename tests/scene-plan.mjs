import assert from 'node:assert/strict';
import {pregamePlan,phasePlan,pregameDuration,selectReportedPlayers} from '../dist/scene-plan.js';
const scenes=['matchup','record-form','venue','recent','lineups','leaders','game-category-1','injury-0','match-standings','compare'].map(id=>({id}));
const a=pregamePlan(scenes,'nba:TOR:CHA',0).map(x=>x.id),b=pregamePlan(scenes,'nba:DEN:LAL',0).map(x=>x.id),c=pregamePlan(scenes,'nba:TOR:CHA',1,a.at(-1)).map(x=>x.id);
assert.notDeepEqual(a,b);assert.notDeepEqual(a,c);assert.notEqual(a.at(-1),c[0]);assert.deepEqual(a,pregamePlan([...scenes].reverse(),'nba:TOR:CHA',0).map(x=>x.id));assert.equal(new Set(a).size,scenes.length);assert.ok(pregameDuration('recent','a')>=12000);
const player=(id,active,pts)=>({athlete:{id},active,stats:[pts],values:{PTS:pts}});
assert.equal(selectReportedPlayers([player('1',true,2),player('2',false,30)]).rows.length,1);
const fallback=selectReportedPlayers([player('1',false,2),player('2',false,30)]);assert.equal(fallback.kind,'game-stats');assert.equal(fallback.rows[0].athlete.id,'2');
console.log('Match-specific order, nonrepeating cycle boundary, stable refresh, reported player selection passed');

const h=['halfhero','halfanalysis','momentum','keymoments','roster','compare','score'].map(id=>({id}));
const h1=phasePlan(h,'nba:1','half',0),h2=phasePlan(h,'nba:2','half',0),h3=phasePlan(h,'nba:1','half',1,h1.at(-1).id);
assert.equal(h1[0].id,'halfhero');assert.notDeepEqual(h1,h2);assert.notEqual(h1.at(-1).id,h3[0].id);assert.deepEqual(h1,phasePlan([...h].reverse(),'nba:1','half',0));
console.log('Halftime scene ordering differs between matches and refresh remains stable');
