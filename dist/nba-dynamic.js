// NBA editorial enhancements. Inputs must be the RELEASED replay snapshot.
import {allowedShot} from './broadcast-engine.js';
import {reportedBasketEvent} from './court-renderer.js';
import {scoringHistory,scoringRun} from './editorial.js';
const known=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
const invalid=p=>/\bno play\b|play nullified|overturned|rescinded/i.test([p?.type?.text,p?.text,p?.shortText].filter(Boolean).join(' '));
const id=v=>String(v??'');
export function clockSeconds(value){
 const m=String(value??'').trim().match(/^(\d{1,2}):([0-5]\d)(?:\.(\d+))?$/);
 if(m)return Number(m[1])*60+Number(m[2])+Number('0.'+(m[3]||0));
 if(/^\d{1,2}(?:\.\d+)?$/.test(String(value??'').trim()))return Number(value);
 return null;
}
export function clutchState(period,clock,away,home){
 const p=known(period),s=clockSeconds(clock),a=known(away),b=known(home);
 return p!==null&&Number.isInteger(p)&&p>=4&&s!==null&&s>0&&s<=300&&a!==null&&b!==null&&Math.abs(a-b)<=5?{period:p,seconds:s,margin:Math.abs(a-b),side:a===b?null:a>b?'away':'home'}:null;
}
export function locatedShots(plays,awayId,homeId,keyFor){
 const knownIds=[id(awayId),id(homeId)].filter(Boolean),unique=new Map();
 for(const p of plays||[]){
  const key=keyFor(p);if(!key||!knownIds.includes(id(p?.team?.id))||!allowedShot(p)||invalid(p)||typeof p.scoringPlay!=='boolean')continue;
  unique.set(key,p);
 }
 return [...unique.values()];
}
export function shotReport(plays,awayId,homeId,keyFor){
 const shots=locatedShots(plays,awayId,homeId,keyFor);
 const counts=[awayId,homeId].map(t=>{
  const rows=shots.filter(p=>id(p.team.id)===id(t)),made=rows.filter(p=>p.scoringPlay===true).length;
  return {attempts:rows.length,made,missed:rows.length-made};
 });
 return {shots,away:counts[0],home:counts[1]};
}
export function momentumState(plays){
 const history=scoringHistory(plays);if(history.length<2)return null;
 const last=history.at(-1),run=scoringRun(history);
 return {history,run,margin:last.diff};
}
// Use a recent located, made shot only. Prefer three-pointers, dunks,
// or late close-game baskets. Replays are illustrative, not tracked movement.
export function selectNbaReplay(plays,awayId,homeId,keyFor,seen=new Set()){
 const recent=(plays||[]).slice(-12);
 for(let i=recent.length-1;i>=0;i--){
  const p=recent[i],key=keyFor(p),points=known(p?.scoreValue);
  if(!key||seen.has(key)||invalid(p)||p?.scoringPlay!==true||![2,3].includes(points))continue;
  const event=reportedBasketEvent(p,awayId,homeId,key);
  if(!event?.start)continue;
  const close=clutchState(p.period?.number,p.clock?.displayValue,p.awayScore,p.homeScore);
  if(points!==3&&!/dunk|alley.oop/i.test([p.type?.text,p.text].join(' '))&&!close)continue;
  return {key,play:p,event};
 }
 return null;
}
const milestones={PTS:[30,40,50,60,70],REB:[15,20,25],AST:[15,20,25],STL:[5,10],BLK:[5,10]};
const labels={PTS:'POINTS',REB:'REBOUNDS',AST:'ASSISTS',STL:'STEALS',BLK:'BLOCKS'};
export class NbaMilestoneTracker{
 constructor(){this.previous=new Map();this.seen=new Set();}
 observe(rows,allow=true){
  const out=[];
  for(const row of rows||[]){
   const player=id(row?.athlete?.id);if(!player||row.didNotPlay)continue;
   for(const [stat,thresholds] of Object.entries(milestones)){
    const value=known(row.values?.[stat]);if(value===null)continue;
    const idKey=player+':'+stat,prev=this.previous.get(idKey);
    this.previous.set(idKey,Math.max(prev??0,value));
    const crossed=thresholds.filter(n=>value>=n&&(prev===undefined||prev<n));
    const fresh=crossed.filter(n=>!this.seen.has(idKey+':'+n));
    for(const n of crossed)this.seen.add(idKey+':'+n);
    const threshold=fresh.at(-1);
    if(allow&&prev!==undefined&&threshold!==undefined)out.push({title:threshold+' '+labels[stat],kind:'milestone',athlete:row.athlete,teamId:row.teamId,stats:value+' '+labels[stat].toLowerCase()+' · confirmed game total',key:'nba-milestone:'+idKey+':'+threshold});
   }
  }
  return out;
 }
}
