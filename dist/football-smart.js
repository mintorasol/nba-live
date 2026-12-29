// Editorial priority, not measured YouTube demand. History is user-entered and local only.
const limit=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const canon=s=>({WSH:'WAS',JAC:'JAX',UM:'MICH',TAMU:'TA&M',IU:'IND',MIZ:'MIZZ',TEXAS:'TEX'}[s]||s);
const code=t=>canon(String(t?.team?.abbreviation||'').toUpperCase());
const key=(a,b)=>[a,b].sort().join(':');
const rivals={
 nfl:['DAL:PHI','CHI:GB','BAL:PIT','BUF:KC','KC:LV','DAL:NYG','DAL:WAS','SF:SEA','LAR:SF','CIN:PIT','BUF:MIA','NE:NYJ','DET:GB','MIN:GB','NYG:PHI','CLE:PIT'],
 ncaaf:['MICH:OSU','ALA:AUB','OU:TEX','ARMY:NAVY','FLA:UGA','FLA:FSU','USC:ND','ORE:ORST','UCLA:USC','MIA:FSU','CLEM:SC','BYU:UTAH','TA&M:TEX','ND:MICH','IOWA:WIS','LSU:ALA']
};
export function smartFootballScore({league,event,competition,teams,base,events=[],history=[]}){
 const [a,b]=teams, matchup=key(code(a),code(b)),rivalry=(rivals[league]||[]).some(s=>key(...s.split(':'))===matchup);
 const notes=[event?.name,event?.shortName,...(competition?.notes||[]).map(n=>n.headline),event?.season?.name].join(' ');
 const postseason=Number(event?.season?.type??competition?.season?.type)===3||/playoff|championship|super bowl|\bbowl\b|wild card|divisional round|conference final/i.test(notes);
 const ranks=teams.map(t=>Number(t.curatedRank?.current)).filter(n=>n>=1&&n<=25);
 const importance=postseason?100:ranks.length===2?93:ranks.length===1?75:rivalry?82:55;
 const start=Date.parse(event.date||competition.date), overlap=events.filter(x=>String(x.id)!==String(event.id)&&Number.isFinite(start)&&Math.abs(Date.parse(x.date)-start)<=90*60000).length;
 const competitionEase=limit(100-overlap*9,35,100);
 const comparable=history.filter(h=>h.league===league&&Number.isFinite(h.views)&&h.views>=0&&Array.isArray(h.teams));
 const matching=comparable.filter(h=>h.teams.some(x=>[code(a),code(b)].includes(canon(x)))).slice(-30);
 const mean=x=>x.reduce((sum,h)=>sum+Math.log1p(h.views),0)/x.length;
 const personal=matching.length&&comparable.length>=2?limit(65+(mean(matching)-mean(comparable))*18,35,95):null;
 const {appeal,quality,balance,time}=base;
 const raw=.39*appeal+.13*quality+.19*balance+.08*time+.14*importance+.07*competitionEase+(rivalry?4:0)+(competition.status?.type?.state==='in'&&balance>=85?2:0);
 const score=Math.round(limit(personal===null?raw:raw*.88+personal*.12,20,98));
 return {score,reason:[postseason?'Postseason':null,rivalry?'Rivalry':null,ranks.length?'Ranked matchup':null,base.reason,matching.length&&personal!==null?'Channel history':null].filter(Boolean).join(' · '),components:{...base,rivalry,importance,competitionEase,overlap,personal,historyCount:matching.length}};
}
export function readFootballHistory(){try{const rows=JSON.parse(localStorage.getItem('fo-football-view-history')||'[]');return Array.isArray(rows)?rows:[]}catch{return []}}
export function recordFootballViews(league,eventId,teams,views){
 if(!['nfl','ncaaf'].includes(league)||!eventId||teams.length!==2||!Number.isInteger(views)||views<0)return false;
 try{const prior=readFootballHistory().filter(h=>h.league!==league||String(h.eventId)!==String(eventId));prior.push({league,eventId:String(eventId),teams:teams.map(code),views});localStorage.setItem('fo-football-view-history',JSON.stringify(prior.slice(-250)));return true}catch{return false}
}
