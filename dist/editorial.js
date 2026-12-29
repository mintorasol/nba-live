import {periodLabel} from './basketball-rules.js';
// Fact-based editorial summaries. This module never estimates missing scores,
// player tracking, possession time or score events.
const ar=x=>Array.isArray(x)?x:[];
export const scoreNumber=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isFinite(+x)&&+x>=0?+x:null;
export function scoringHistory(plays){
 const rows=[];
 for(const p of ar(plays)){
  const a=scoreNumber(p.awayScore),b=scoreNumber(p.homeScore);
  if(a===null||b===null)continue;
  const last=rows.at(-1);if(last&&a===last.a&&b===last.b)continue;
  rows.push({a,b,diff:a-b,period:p.period?.number??p.period,clock:p.clock?.displayValue||'',play:p});
 }
 // The first reported point is a baseline, not assumed to be the first score.
 return rows;
}
export function scoringRun(history){
 const rows=ar(history);let side=null,points=0;
 for(let i=rows.length-1;i>0;i--){
  const p=rows[i],prev=rows[i-1],da=p.a-prev.a,db=p.b-prev.b;
  if(da<0||db<0||da>0&&db>0||da===0&&db===0)break;
  const s=da>0?'away':'home',pts=da>0?da:db;
  if(side&&side!==s)break;
  side=s;points+=pts;
 }
 return side&&points?{side,points}:null;
}
export function keyMoments(plays,football){
 const unique=new Map();
 for(const p of ar(plays)){
  const type=String(p.type?.text||p.shortDescription||'');
  const text=String(p.text||p.shortText||'');
  if(/\bno play\b|play nullified/i.test(text))continue;
  const isScore=p.scoringPlay===true||p.scoringPlay===1;
  const special=football?/interception|fumble recovery|downs|blocked punt|blocked field goal|safety/i.test(type):/technical foul|ejection|flagrant foul|turnover|steal|block/i.test(type);
  const explosive=football&&/rush|pass|run|reception/i.test(type)&&!(/penalty|fumble|intercept|return/i.test(text))&&Number(p.statYardage)>=20;
  if(!isScore&&!special&&!explosive)continue;
  const id=String(p.id??p.sequenceNumber??[p.period?.number,p.clock?.displayValue,text].join('|'));
  unique.set(id,{p,kind:isScore?'SCORING PLAY':explosive?'BIG GAIN':'KEY PLAY'});
 }
 return [...unique.values()].reverse();
}
export function driveHistory(data){
 const current=data?.drives?.current,all=ar(data?.drives?.previous).map(d=>({...d,active:false}));
 if(current){const i=all.findIndex(d=>current.id!=null&&String(d.id)===String(current.id));if(i>=0)all.splice(i,1);all.push({...current,active:true})}
 return all.reverse();
}
export function periodMargins(a,b,league="nba"){
 const x=ar(a?.linescores),y=ar(b?.linescores);
 return Array.from({length:Math.max(x.length,y.length)},(_,i)=>{
  const av=scoreNumber(x[i]?.value??x[i]?.displayValue),bv=scoreNumber(y[i]?.value??y[i]?.displayValue);
  return av===null||bv===null?null:{period:periodLabel(i+1,league),a:av,b:bv,diff:av-bv};
 }).filter(Boolean);
}
