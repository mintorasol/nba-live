import {listRows} from './data.js';
import {footballGroups} from './football-data.js';
import {hashText} from './scene-plan.js';

const known=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&!/^[-—]+$/.test(String(v));
const number=v=>known(v)&&Number.isFinite(Number(v))?Number(v):null;
const labels={PTS:'Points',REB:'Rebounds',AST:'Assists',STL:'Steals',BLK:'Blocks',FG:'Field goals'};
const compact=(xs)=>xs.filter(x=>known(x.value));
function best(rows,key){
 return rows.filter(r=>number(r.values[key])!==null).sort((a,b)=>number(b.values[key])-number(a.values[key]))[0];
}
function basketball(data,id){
 const rows=listRows(data,id).filter(r=>r.athlete?.id&&!r.didNotPlay&&r.stats?.length);
 return ['PTS','REB','AST'].flatMap(k=>{
  const r=best(rows,k);if(!r)return [];
  return [{category:labels[k],unit:k,value:r.values[k],athlete:r.athlete,stats:compact(['PTS','REB','AST'].map(label=>({label,value:r.values[label]}))),teamId:String(id)}];
 });
}
const groupspec=[
 {name:'Passing yards',match:/passing/i,unit:'YDS',keys:['C/ATT','YDS','TD','INT','QBR']},
 {name:'Rushing yards',match:/rushing/i,unit:'YDS',keys:['CAR','YDS','TD','AVG','LONG']},
 {name:'Receiving yards',match:/receiving/i,unit:'YDS',keys:['REC','YDS','TD','AVG','LONG']}
];
function football(data,id){
 const groups=footballGroups(data,id);
 return groupspec.flatMap(spec=>{
  const g=groups.find(x=>spec.match.test(x.title));if(!g)return [];
  const normalize=s=>String(s||'').toUpperCase().trim();
  const index=g.labels.findIndex(l=>/^(YDS|YARDS)$/i.test(String(l)));
  if(index<0)return [];
  const rows=g.rows.filter(r=>r.athlete?.id&&number(r.stats[index])!==null).sort((a,b)=>number(b.stats[index])-number(a.stats[index]));
  const r=rows[0];if(!r)return [];
  const vals=new Map(g.labels.map((label,i)=>[normalize(label),r.stats[i]]));
  vals.set('YDS',r.stats[index]);
  const stats=compact(spec.keys.map(label=>({label,value:vals.get(label)}))).slice(0,4);
  return [{category:spec.name,unit:'YDS',value:r.stats[index],athlete:r.athlete,stats,teamId:String(id)}];
 });
}
export function breakLeaders(data,id,isFootball=false){return isFootball?football(data,id):basketball(data,id)}
export function breakFeature(away,home,seed,ordinal=0){
 // Interleave teams, keep one entry per athlete; no season stats or invented figures.
 const alternated=Array.from({length:Math.max(away.length,home.length)},(_,i)=>[away[i],home[i]]).flat().filter(Boolean);
 const distinct=[...new Map(alternated.map(z=>[z.teamId+':'+z.athlete.id,z])).values()];
 return distinct.length?distinct[(hashText(seed)+Math.max(0,ordinal))%distinct.length]:null;
}
export function breakLayout(seed,ordinal=0){
 return ['left','center','right'][(hashText(seed)+Math.max(0,ordinal))%3];
}
export function breakReason(competition,latest){
 const t=competition?.status?.type||{},type=String(t.name||''),desc=String(t.description||'');
 if(/END_OF_(?:1ST|3RD|FIRST|THIRD)_QUARTER/i.test(type)||/end of (?:1st|3rd|first|third) quarter/i.test(desc))return 'Quarter break';
 const p=String(latest?.type?.text||latest?.shortDescription||'');
 if(/official timeout/i.test(p)||/official timeout/i.test(desc))return 'Official timeout';
 if(/media timeout|tv timeout/i.test(p)||/media timeout|tv timeout/i.test(desc))return 'Media timeout';
 return 'Timeout';
}
