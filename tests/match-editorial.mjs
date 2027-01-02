import assert from 'node:assert/strict';
import {matchupPregameScenes,driveTracker,redZoneState} from '../dist/match-editorial.js';
const scenes=['matchup','venue','leaders','game-category-0','match-standings','injury-0','season','league-leader-0','standing-east','standings-west','headlines','around-pre','playoff-0'].map(id=>({id}));
assert.deepEqual(matchupPregameScenes(scenes,'nba'),scenes);
assert.deepEqual(matchupPregameScenes(scenes,'nfl'),scenes);
const p={id:'p3',team:{id:'1'},type:{text:'Rush'}};
const sit={possession:'1',direction:1,distance:18};
const drive={team:{id:'1'},plays:[{id:'p1'},{id:'p2'},p],yards:27,timeElapsed:{displayValue:'2:19'}};
assert.deepEqual(driveTracker(drive,p,sit),{owner:'1',count:3,yards:27,elapsed:'2:19'});
assert.equal(driveTracker(drive,{id:'p2'},sit),null);
assert.equal(driveTracker(drive,p,{...sit,possession:'2'}),null);
assert.equal(driveTracker(drive,{...p,scoringPlay:true},sit),null);
assert.equal(driveTracker({...drive,plays:[...drive.plays,{id:'future'}]},p,sit),null);
assert.deepEqual(redZoneState(sit),{distance:18,direction:1});
for(const distance of [0,21,null,'',undefined])assert.equal(redZoneState({...sit,distance}),null);
assert.equal(redZoneState({...sit,possession:null}),null);
console.log('Match editorial and buffered football insights passed');

 // Exercise the actual scene builders with synthetic reported data, without a network call.
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../dist/broadcast.js',import.meta.url),'utf8');
 const builders=source.slice(source.indexOf('function additionalPreScenes(){'),source.indexOf(' if(phase===\'timeout\')',source.indexOf('function buildScenes(){')));
 const make=new Function('league','matchupPregameScenes',`
 const phase='pre',presentationPreference='manual',a={},b={},d={},news=[{}],football=false,desc={headlines:{title:'News'},matchup:{title:'Match'}};
 const metrics=()=>[],leaderEntries=()=>[],array=x=>x||[],venue=()=> 'Venue details pending',starters=()=>[],seriesRows=()=>[],matchupStanding=()=>false,injuryScenes=()=>[],metricGroups=()=>[],seasonMatchMetrics=()=>[],trendGames=()=>[],splitRecord=()=>null,aroundGames=()=>[{}],standingScenes=()=>[{id:'standing-0'}],globalLeaderScenes=()=>[{id:'league-leader-0'}],playoffScenes=()=>[{id:'playoff-0'}],pregamePlan=x=>x,matchSceneKey=()=>league,preCycle=0,preAvoid='';
 ${builders}
 }
 return buildScenes().map(x=>x.id);
 `);
 for(const league of ['nba','nfl','ncaaf','wnba','ncaam'])for(const expected of ['headlines','around-pre','standing-0','league-leader-0','playoff-0'])assert.ok(make(league,matchupPregameScenes).includes(expected),league+' '+expected);
 assert.match(source,/async function refreshLeagueLeaders\(\)\{if\(sample\)return;/);
 console.log('Restored pregame scenes included by actual builder for all five leagues; league-leader refresh enabled');
