// Match-event graphics: consume only the released, synchronized replay view.
import {scoringHistory,scoringRun} from './editorial.js';
const number=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
const textOf=p=>[p?.type?.text,p?.shortDescription,p?.text,p?.shortText].filter(Boolean).join(' ');
export function classifyEvent(p,football=false){
 const text=textOf(p),type=String(p?.type?.text||p?.shortDescription||''),points=number(p?.scoreValue);
 if(!p||/\bno play\b|play nullified|overturned/i.test(text))return null;
 if(football){
  if(p.scoringPlay&&/touchdown/i.test(text))return {title:'TOUCHDOWN',kind:'score',value:'+'+(points??6)};
  if(p.scoringPlay&&/field goal/i.test(text))return {title:'FIELD GOAL',kind:'score',value:points!==null?'+'+points:''};
  if(p.scoringPlay&&/safety/i.test(text))return {title:'SAFETY',kind:'score',value:points!==null?'+'+points:''};
  if(/intercept/i.test(type))return {title:'INTERCEPTION',kind:'defense'};
  if(/fumble/i.test(type)&&/recover|lost/i.test(text))return {title:'FUMBLE RECOVERY',kind:'defense'};
  if(/\bsack\b/i.test(type))return {title:'SACK',kind:'defense'};
  const yards=number(p.statYardage);
  if(yards>=20&&/rush|pass|run|reception/i.test(type)&&!/penalty|intercept|fumble/i.test(text))return {title:'BIG PLAY',kind:'run',value:'+'+yards+' YDS'};
  return null;
 }
 if(p.scoringPlay&&[1,2,3].includes(points))return {title:points===3?'THREE-POINTER':points===2?'BASKET MADE':'FREE THROW',kind:'score',value:'+'+points,assisted:/\bassist(?:s|ed)?\b/i.test(text)};
 if(/\bblock(?:s|ed)?\b/i.test(type)||/\bblocks\b/i.test(text))return {title:'BLOCK',kind:'defense',secondary:/\bblocks\b/i.test(text)&&!/^(block|blocked shot)$/i.test(type)};
 if(/\bsteal(?:s)?\b/i.test(type)||/\bsteals\b/i.test(text))return {title:'STEAL',kind:'defense',secondary:/\bsteals\b/i.test(text)&&!/^steal$/i.test(type)};
 if(/\bassist(?:s|ed)?\b/i.test(type))return {title:'ASSIST',kind:'assist'};
 if(/personal foul|shooting foul|offensive foul|loose ball foul|technical foul|flagrant foul/i.test(type))return {title:/technical/i.test(type)?'TECHNICAL FOUL':/flagrant/i.test(type)?'FLAGRANT FOUL':'PERSONAL FOUL',kind:'foul'};
 return null;
}
const categories=['PTS','REB','AST','STL','BLK'];
function doubles(values){const nums=categories.map(k=>number(values?.[k]));return nums.every(n=>n!==null)?nums.filter(n=>n>=10).length:null}
export class NotificationTracker{
 constructor(){this.players=new Map();this.seen=new Set();this.runSide=null;this.runPoints=0;this.primed=false;}
 observe({rows=[],history=[],play,key,football=false,allowPlay=true,nba=false}){
  const output=[],wasPrimed=this.primed;
  for(const row of rows){
   const id=String(row.athlete?.id||'');if(!id)continue;
   const count=doubles(row.values),previous=this.players.get(id);
   if(count===null)continue;
   this.players.set(id,Math.max(count,previous??0));
   if(!football&&wasPrimed&&previous!==undefined&&count>=2&&count>previous){
    const level=Math.min(3,count),eventKey='milestone:'+id+':'+level;
    if(!this.seen.has(eventKey)){this.seen.add(eventKey);output.push({title:level===3?'TRIPLE-DOUBLE':'DOUBLE-DOUBLE',kind:'milestone',athlete:row.athlete,teamId:row.teamId,stats:categories.filter(k=>number(row.values[k])>=10).map(k=>row.values[k]+' '+k).join(' · '),key:eventKey})}
   }
  }
  const run=football?null:scoringRun(scoringHistory(history));
  if(run){
   const before=this.runSide===run.side?this.runPoints:0;
   const threshold=(nba?[6,10,15,20,25,30]:[8,10,15,20,25,30]).filter(n=>run.points>=n&&before<n).at(-1);
   if(wasPrimed&&threshold)output.push({title:run.points+'–0 SCORING RUN',kind:'run',side:run.side,stats:run.points+' unanswered points',key:'run:'+key+':'+threshold});
   this.runSide=run.side;this.runPoints=run.points;
  }else{this.runSide=null;this.runPoints=0}
  this.primed=true;
  if(key&&!this.seen.has('play:'+key)){this.seen.add('play:'+key);const event=classifyEvent(play,football);if((wasPrimed||allowPlay==='demo')&&allowPlay&&event)output.unshift({...event,key:'play:'+key,play});}
  return output;
 }
}
