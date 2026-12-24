// Stable, game-specific editorial ordering. Data refreshes do not shuffle scenes.
export function hashText(value){let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
// Seeded Fisher–Yates: stable through feed refresh, distinct by match, phase and cycle.
function shuffleScenes(scenes,key,cycle){
 let seed=hashText(key+'|'+cycle),items=[...scenes].sort((a,b)=>a.id.localeCompare(b.id));
 const rand=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
 for(let i=items.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[items[i],items[j]]=[items[j],items[i]]}return items;
}
export function phasePlan(scenes,matchKey,phase,cycle=0,avoidFirst=''){
 const byGroup=new Map();for(const scene of scenes){const key=scene.group||scene.id;if(!byGroup.has(key))byGroup.set(key,[]);byGroup.get(key).push(scene)}
 const items=shuffleScenes([...byGroup.entries()].map(([id,rows])=>({id,rows})),matchKey+'|'+phase,cycle).flatMap(g=>g.rows.sort((a,b)=>(a.order??0)-(b.order??0)));
 const fixed=cycle===0?({half:'halfhero',timeout:'timeout',final:'finaldesk'})[phase]:null;
 const openings=phase==='pre'?items.filter(s=>['matchup','venue','record-form','match-standings','lineups','season','recent','series','leaders'].includes(s.id)):fixed?items.filter(s=>s.id===fixed):[];
 const opener=openings.find(x=>x.id!==avoidFirst)||openings[0];
 if(opener){items.splice(items.indexOf(opener),1);items.unshift(opener)}
 if(items.length>1&&items[0].id===avoidFirst)items.push(items.shift());
 return items;
}
export function pregamePlan(scenes,matchKey,cycle=0,avoidFirst=''){return phasePlan(scenes,matchKey,'pre',cycle,avoidFirst)}
export function pregameDuration(id,matchKey,cycle=0){const base=id==='venue'?12000:/injury|game-category|leader|lineup/.test(id)?15000:17000;return base+(hashText(matchKey+'|'+id+'|'+cycle)%5)*1000}
export function selectReportedPlayers(rows){
 const list=rows.filter(r=>r?.athlete?.id&&!r.didNotPlay&&!r.ejected),active=list.filter(r=>r.active===true||r.onCourt===true||r.isOnCourt===true);
 if(active.length)return {kind:'on-court',rows:active.slice(0,5),total:active.length};
 const played=list.filter(r=>r.stats?.length&&Object.values(r.values||{}).some(x=>x!=null&&x!=='—'&&x!=='--'));
 return {kind:'game-stats',rows:played.sort((a,b)=>(Number(b.values?.PTS)||0)-(Number(a.values?.PTS)||0)).slice(0,5),total:played.length};
}
