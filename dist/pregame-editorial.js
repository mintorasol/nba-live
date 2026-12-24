/* Data-driven pregame pages; every ranking and metric is traceable to the feed. */
const list=x=>Array.isArray(x)?x:[];
const id=r=>String(r?.team?.id??r?.id??r?.team??'');
export function standingsGroups(data){
 const out=[];
 function walk(v,parents=[]){
  if(!v||typeof v!=='object')return;
  const title=v.name||v.displayName||v.header||v.shortName||'';
  const path=title?[...parents,title]:parents;
  const rows=list(v.standings?.entries||v.entries);
  if(rows.length)out.push({title:title||'Reported standings',conference:v.conferenceHeader||parents.find(x=>/eastern|western|\bAFC\b|\bNFC\b/i.test(x))||'',rows});
  for(const c of list(v.children||v.groups))walk(c,path)
 }
 walk(data);return out;
}
function uniqueRows(rows){return [...new Map(rows.filter(r=>id(r)).map(r=>[id(r),r])).values()]}
export function standingsPages(groups,league,sort,full=false){
 const all=uniqueRows(groups.flatMap(g=>g.rows));if(!all.length)return [];
 const named=[{title:full?league.toUpperCase()+' · overall standings':'Reported standings · available teams',rows:all}];
 if(league==='nba'||league==='nfl'){
  const names=league==='nba'?['Eastern','Western']:['AFC','NFC'];
  for(const name of names){
   const rows=uniqueRows(groups.filter(g=>new RegExp('\\b'+name+'\\b','i').test(g.title+' '+g.conference)).flatMap(g=>g.rows));
   if(rows.length)named.push({title:name+' Conference standings',rows})
  }
 }
 named.push(...groups);
 const seen=new Set(),pages=[];
 for(const g of named){
  const rows=sort(uniqueRows(g.rows));if(!rows.length)continue;
  const key=rows.map(id).sort().join('|');if(seen.has(key))continue;seen.add(key);
  const gi=pages.length, total=Math.ceil(rows.length/16);
  for(let i=0;i<total;i++)pages.push({id:'standing-'+gi+'-'+i,group:'standings-'+gi,order:i,title:g.title,rows:rows.slice(i*16,i*16+16),start:i*16,total:rows.length});
 }
 return pages;
}
export function leaderCategory(title,football){
 const t=String(title||'').toLowerCase();
 if(football){const type=['passing','rushing','receiving'].find(x=>t.includes(x));if(!type)return '';if(/touchdown|\btds?\b/.test(t))return type+' touchdowns';if(/yard|yds/.test(t)||t===type||t===type+' leaders')return type+' yards';return ''}
 if(/three.point|3.point/.test(t))return 'Three-pointers';if(/points|scoring/.test(t))return 'Points';if(/rebounds/.test(t))return 'Rebounds';if(/assists/.test(t))return 'Assists';if(/steals/.test(t))return 'Steals';if(/blocks/.test(t))return 'Blocks';return '';
}
export function metricGroups(rows,football){
 const attack=football?/points for|points per game|passing|rushing|total yards|offen|first downs|third down|red zone/i:/points per game|field goal|three point|free throw|assists|offensive rebounds/i;
 const defend=football?/against|allowed|defen|sacks|interceptions|tackles|takeaways/i:/against|defen|blocks|steals|rebound/i;
 const control=football?/turnover|penalt|possession|conversion|fumble/i:/turnover|foul|streak|last ten/i;
 return [{id:'attack',title:'Offensive matchup',rows:rows.filter(m=>attack.test(m.label))},{id:'defence',title:'Defensive matchup',rows:rows.filter(m=>defend.test(m.label))},{id:'control',title:'Efficiency & discipline',rows:rows.filter(m=>control.test(m.label))}].filter(g=>g.rows.length>=2).map(g=>({...g,rows:g.rows.slice(0,7)}));
}
export function visualStyle(match,scene,cycle,variant){
 let h=2166136261;for(const c of match+'|'+scene+'|'+cycle){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0}
 return {look:(h+variant)%6,duration:16+h%19,angle:((h>>>8)%52)-26};
}
export function reconcileOrder(previous,next){
 const map=new Map(next.map(s=>[s.key,s]));const result=[];
 for(const old of previous){if(map.has(old.key)){result.push(map.get(old.key));map.delete(old.key)}}
 return [...result,...map.values()];
}
