import {periodLabel} from './basketball-rules.js';
import {ordered,competition} from './data.js';
import {playKey} from './football-feed.js';
const number=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
export function playScore(p){const a=number(p?.awayScore),b=number(p?.homeScore);return a===null||b===null?null:[a,b]}
export function competitionScore(c){const [a,b]=ordered(c),x=number(a?.score),y=number(b?.score);return x===null||y===null?null:[x,y]}
export const equalScore=(a,b)=>!!a&&!!b&&a[0]===b[0]&&a[1]===b[1];
const period=p=>Number(p?.period?.number??p?.period??p?._observedPeriod)||0;
function lastPair(rows){for(let i=rows.length-1;i>=0;i--){const pair=playScore(rows[i]);if(pair)return pair}return null}
export function replayCompetition(source,play,history,previous=null,league="nba"){
 if(!play)return source;
 const pair=playScore(play)||lastPair(history)||competitionScore(previous);
 const p=period(play)||Number(previous?.status?.period)||1;
 const clock=play.clock?.displayValue||play._observedClock||previous?.status?.displayClock||'—';
 const competitors=(source.competitors||[]).map(t=>{
  const idx=t.homeAway==='home'?1:0,score=pair?.[idx]??null;
  let cumulative=0,valid=true;const linescores=[];
  for(let i=1;i<=p;i++){
   const prior=lastPair(history.filter(z=>period(z)===i)),official=t.linescores?.[i-1];
   let value=null;
   if(i===p&&score!==null&&valid)value=score-cumulative;
   else if(i<p&&prior&&valid)value=prior[idx]-cumulative;
   else if(i<p)value=number(official?.value??official?.displayValue);
   if(value===null||value<0){valid=false;linescores.push({displayValue:'—'});}
   else{cumulative+=value;linescores.push({value,displayValue:String(value)})}
  }
  const {leaders,...identity}=t;return {...identity,score:score===null?'—':String(score),linescores};
 });
 return {...source,competitors,status:{...source.status,type:{state:'in',name:'STATUS_IN_PROGRESS',description:'In Progress',completed:false},period:p,displayPeriod:play.period?.displayValue||periodLabel(p,league),displayClock:String(clock)}};
}
export function summarySafeForPlay(summary,summaryLatest,history){
 if(!summaryLatest)return false;
 const index=history.findIndex(p=>playKey(p)===playKey(summaryLatest));
 if(index<0)return false;
 return equalScore(competitionScore(competition(summary)),playScore(summaryLatest)||lastPair(history.slice(0,index+1)));
}
export function metadataOnly(summary){const {boxscore,leaders,winprobability,drives,scoringPlays,plays,situation,...rest}=summary||{};return rest}
export function replayData(base,c,history,situation){return {...base,competitions:[c],plays:history,situation:situation||undefined}}
export function readyCheckpoint(checkpoint,current,now,readyAt){return !!checkpoint&&checkpoint.anchor===current?.key&&checkpoint.releaseAt<=now&&readyAt<=now}
