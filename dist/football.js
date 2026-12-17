import {competition,ordered,state,record,esc,img,color,pale,etTime,etStartTime,dayET} from "./data.js?v=29";
import {leagueKey,leagueInfo,leagueLogo,leaguePhoto,leagueCode,loadLeagueBoard,loadLeagueSummary} from "./leagues.js?v=29";
import {arr,footballPlays,footballGroups,footballMetrics,driveSituation,footballLeaders,scoringEvents} from "./football-data.js";
import {createAudioPlayer,audioSettings} from "./audio.js";
import {arrangeTemplate,selectBroadcastTemplate,shuffledSceneDeck,sceneVariant,leaderGroupSizes} from "./template.js?v=28";
import {pregameCountdown} from "./countdown.js?v=29";
const q=new URLSearchParams(location.search),stage=document.getElementById("football-stage"),unlock=document.getElementById("audio-unlock"),league=leagueKey(q.get("league"))==="ncaaf"?"ncaaf":"nfl",label=leagueInfo(league).label,game=q.get("game")||"",date=/^\d{4}-\d{2}-\d{2}$/.test(q.get("date")||"")?q.get("date"):dayET(),interval=[5,10,20,30].includes(+q.get("interval"))?+q.get("interval"):5;
const preview=q.get("preview")==="1"||window.top!==window.self,showField=q.get("court")!=="0",showTicker=q.get("ticker")!=="0",density=q.get("density")||"full",theme=q.get("theme")||"auto";
const template=selectBroadcastTemplate(game?league+":"+game:"",preview);
let summary=null,board=null,updated=null,failed=false,stopped=false,gameTimer,boardTimer,rotateTimer,clockTimer,pregameTimer,signature="",page=0,tickerPage=0,preSegmentIndex=0,backoff=0;
const SCENE_INTERVAL_MS=12000,TICKER_INTERVAL_MS=12000,BOARD_INTERVAL_MS=15000;
let footballRecent=[],footballTomorrow=[],footballAroundLoaded=false,footballAroundBusy=false,footballAroundStarted=false,footballAroundTimer=null;
const audio=createAudioPlayer({settings:audioSettings(q),preview,sport:"football",onBlocked:()=>{if(!preview)unlock.hidden=false},onReady:()=>unlock.hidden=true,onError:()=>{if(!preview){unlock.hidden=false;unlock.textContent="Retry match audio"}}});unlock.onclick=async()=>{unlock.disabled=true;try{if(await audio.unlock())unlock.hidden=true}finally{unlock.disabled=false}};void audio.start();
const team=x=>x?.team||{},code=t=>leagueCode(t,league),logo=t=>img(leagueLogo(t,league),"fb-logo",code(t)),photo=a=>img(leaguePhoto(a,league),"fb-photo",a?.displayName||"Player"),full=t=>t?.displayName||t?.name||code(t),short=t=>t?.shortDisplayName||t?.location||t?.name||code(t),missing=(v="Not available from the data provider.")=>'<div class="fb-missing">'+esc(v)+'</div>';
const panel=(title,note,body,cl="")=>'<section class="fb-panel '+cl+'"><header><strong>'+esc(title)+'</strong><span>'+esc(note||"")+'</span></header>'+body+'</section>';
const columns=layout=>layout.map(group=>'<div class="fb-col">'+group.join("")+'</div>').join("");
const selected=()=>arr(board?.events).find(e=>String(e.id)===game),comp=()=>competition(summary)||competition(selected());
function isHalftime(c){if(state(c)!=="in")return false;const status=c?.status||{},details=[status.type?.description,status.type?.detail,status.type?.shortDetail].filter(Boolean).join(" ");return /half[\s-]*time/i.test(details)||(Number(status.period)===2&&/^(?:0:00|00:00)$/.test(status.displayClock||""))}
const showPregameInfo=c=>state(c)==="pre"||isHalftime(c);
function scale(){const mobile=innerWidth<760;document.body.classList.toggle("fb-mobile",mobile);if(mobile){stage.style.width="100%";stage.style.height="auto";stage.style.zoom="1"}else{let z=Math.min(innerWidth/1920,innerHeight/1080);stage.style.width=innerWidth/z+"px";stage.style.height=innerHeight/z+"px";stage.style.zoom=z}}addEventListener("resize",scale);scale();
function setTheme(a,b){const ac=color(a,"#224d86"),bc=color(b,"#a42830");for(const [k,v] of Object.entries({"--fa":ac,"--fb":bc,"--fap":pale(ac,.12),"--fbp":pale(bc,.12),"--fb-bg":theme==="white"?"#f6f8fa":theme==="ice"?"#eaf2fa":theme==="warm"?"#faf4e9":pale(ac,.045)}))stage.style.setProperty(k,v)}
function top(c,a,b){const st=state(c),p=c.status?.period,status=c.status?.type?.description||"Scheduled",clock=st==="pre"?pregameCountdown(c.date||selected()?.date):st==="post"?"FINAL":c.status?.displayClock||"—",desc=st==="pre"?"KICKOFF IN":st==="post"?"GAME COMPLETE":isHalftime(c)?"HALFTIME":(p?"Q"+p+" · ":"")+status.toUpperCase(),cols=Math.max(4,arr(a.linescores).length,arr(b.linescores).length);
 const qtable=st==="pre"?'': '<table class="fb-quarters"><thead><tr><th></th>'+Array.from({length:cols},(_,i)=>'<th>'+(i<4?i+1:"OT"+(i-3))+'</th>').join("")+'<th>T</th></tr></thead><tbody>'+[a,b].map(x=>'<tr><th>'+esc(code(team(x)))+'</th>'+Array.from({length:cols},(_,i)=>'<td>'+esc(x.linescores?.[i]?.displayValue??x.linescores?.[i]?.value??"–")+'</td>').join("")+'<td>'+esc(x.score??"–")+'</td></tr>').join("")+'</tbody></table>';
 const th=(x,h)=>'<div class="fb-team '+(h?"home":"away")+'">'+logo(team(x))+'<div class="fb-name"><h1>'+esc(short(team(x)))+'</h1><span>'+esc(full(team(x)))+' · '+esc(record(x))+'</span></div>'+(st==="pre"?"":'<b class="fb-score">'+esc(x.score??"–")+'</b>')+'</div>';
 const venue=summary?.gameInfo?.venue?.fullName||c.venue?.fullName||"";
 return '<div class="fb-top"><strong>FLAGGED <em>OUT</em> <small>'+label+' GAME CENTER</small></strong><b class="'+(failed?"stale":"")+'">'+esc(failed?"STALE · LAST KNOWN DATA":st==="pre"?"PREGAME COVERAGE":st==="post"?"GAME COMPLETE":"● LIVE GAME DATA")+'</b><span>'+esc(status)+'</span></div><div class="fb-scoreboard">'+th(a,false)+'<div class="fb-clock"><span>'+esc(desc)+'</span><strong class="'+(st==="pre"?"tip":"")+'">'+esc(clock)+'</strong>'+(st==="pre"?'<small>'+esc(venue)+'</small>':qtable)+'</div>'+th(b,true)+'</div>';
}
function ticker(){if(!showTicker)return "";const all=arr(board?.events).filter(e=>String(e.id)!==game&&ordered(competition(e)).every(x=>x?.team));if(!all.length)return "";const n=7,s=(tickerPage%Math.ceil(all.length/n))*n;return '<div class="fb-ticker">'+all.slice(s,s+n).map(e=>{const c=competition(e),st=state(c);return '<div class="fb-tick"><small>'+esc(st==="pre"?etStartTime(e.date):st==="post"?"FINAL":"Q"+(c.status?.period||"")+" · "+(c.status?.displayClock||""))+'</small>'+ordered(c).map(x=>'<span>'+logo(team(x))+'<b>'+esc(code(team(x)))+'</b><strong>'+esc(st==="pre"?record(x):x.score??"–")+'</strong></span>').join("")+'</div>'}).join("")+'</div>'}
function plays(d,a,b,scoring=false,maxPeriod=null){const ps=(scoring?scoringEvents(d):footballPlays(d)).filter(x=>maxPeriod===null||Number(x.period?.number||x.period||0)<=maxPeriod).slice().reverse().slice(0,scoring?7:7);if(!ps.length)return missing(scoring?"No scoring events reported yet.":"Play-by-play will appear when the provider reports it.");const get=id=>[team(a),team(b)].find(t=>String(t.id)===String(id));return '<div class="fb-play-list">'+ps.map((x,i)=>{const t=get(x.team?.id||x.start?.team?.id||x.end?.team?.id),kind=x.type?.text||"Play",sc=x.scoringPlay===true||x.scoringPlay===1,period=x.period?.number||x.period||"",clock=x.clock?.displayValue||"",ath=arr(x.participants).find(p=>p.athlete)?.athlete||arr(x.athletesInvolved).find(p=>p.athlete)?.athlete;return '<article class="fb-play '+(sc?"scoring":"")+'">'+(t?logo(t):'<div class="fb-icon">●</div>')+'<div><div class="fb-play-head"><b>'+esc(kind)+'</b><small>'+esc(period?"Q"+period:"")+' '+esc(clock)+'</small></div><p>'+esc(x.text||x.shortText||x.shortDescription||kind)+'</p>'+(i===0&&ath?'<div class="fb-latest-player">'+photo(ath)+'<strong>'+esc(ath.displayName||ath.shortName||"Player")+'</strong></div>':'')+'</div>'+(x.awayScore!=null&&x.homeScore!=null?'<strong>'+esc(x.awayScore)+'–'+esc(x.homeScore)+'</strong>':'<span></span>')+'</article>'}).join("")+'</div>'}
function field(d,a,b){
 if(!showField)return "";
 const s=driveSituation(d,selected()),t=[team(a),team(b)].find(x=>String(x.id)===s.possession),st=state(comp()),dist=st==="in"?s.distance:null;
 let marker="";
 if(dist!==null){
  const possessionTeam=[team(a),team(b)].find(teamEntry=>String(teamEntry.id)===String(s.possession));
  const yardLine=s.yardLine;
  let fieldPercent=null;
  if(yardLine){
   const possessionCode=code(possessionTeam||{});
   fieldPercent=yardLine.side===possessionCode?(100-yardLine.yard):yardLine.yard;
  }else{
   const possessionAway=String(s.possession)===String(team(a).id);
   fieldPercent=possessionAway?(100-dist):dist;
  }
  const left=8+fieldPercent*.84;
  marker='<div class="fb-marker" style="left:'+Math.max(8,Math.min(92,left)).toFixed(1)+'%"><span></span></div>';
 }
 return panel("Field position",t?code(t)+" possession":"Drive tracker",
  '<div class="fb-field-wrap"><div class="fb-field-top"><b>'+esc(st==="post"?"Game complete":s.down||"Down & distance unavailable")+'</b><span>'+esc(dist!==null?(dist+" yd to end zone"):s.yard||"Position unavailable")+'</span></div><div class="fb-field"><div class="fb-endzone away">'+esc(code(team(a)))+'</div><div class="fb-yardline">'+Array.from({length:9},(_,i)=>'<i><span>'+((i+1)*10)+'</span></i>').join("")+'</div><div class="fb-endzone home">'+esc(code(team(b)))+'</div>'+marker+'</div><div class="fb-field-caption">'+(dist!==null?"Schematic · live ball position":"Schematic · no current field position")+'</div>'+(s.drive?'<p class="fb-drive">'+esc(s.drive)+'</p>':"")+'</div>',
 "fb-field-panel");
}
function metric(d,a,b,rows=footballMetrics(d,team(a).id,team(b).id)){return rows.length?'<div class="fb-metric-list">'+rows.map(x=>{let v=Number(String(x.a).replace(/%/g,"")),w=Number(String(x.b).replace(/%/g,"")),r=Number.isFinite(v)&&Number.isFinite(w)&&v+w>0?Math.max(0,Math.min(100,100*v/(v+w))):null;return '<div class="fb-metric"><b>'+esc(x.a)+'</b><div><span>'+esc(x.label)+'</span>'+(r===null?"":'<div class="fb-bars"><i style="width:'+r+'%"></i><i style="width:'+(100-r)+'%"></i></div>')+'</div><b>'+esc(x.b)+'</b></div>'}).join("")+'</div>':missing("Team statistics will populate when available.")}
const teamtitle=(t,n="")=>'<div class="fb-team-title">'+logo(t)+'<strong>'+esc(full(t))+'</strong><small>'+esc(n)+'</small></div>';
function playerBoxes(d,a,b){const size=density==="compact"?5:4,groups=x=>footballGroups(d,team(x).id).flatMap(g=>Array.from({length:Math.ceil(g.rows.length/size)},(_,i)=>({...g,rows:g.rows.slice(i*size,(i+1)*size)}))),pg=[groups(a),groups(b)];if(!pg.some(x=>x.length))return panel("Player box scores","Awaiting stats",missing("Passing, rushing, receiving and defensive stats will appear when provided."));
 return panel("Player box scores","Auto-rotating",'<div class="fb-boxes">'+[a,b].map((x,i)=>{const p=pg[i],g=p[page%p.length];if(!g)return teamtitle(team(x))+missing("No player stats reported.");const labs=g.labels.slice(0,10);return teamtitle(team(x),g.title.toUpperCase())+'<div class="fb-boxpart"><span>'+esc(g.title)+'</span><span>'+((page%p.length)+1)+' / '+p.length+'</span></div><table class="fb-player-table"><thead><tr><th>PLAYER</th>'+labs.map(v=>'<th>'+esc(v)+'</th>').join("")+'</tr></thead><tbody>'+g.rows.map(r=>'<tr><td>'+photo(r.athlete)+'<span>'+esc(r.athlete.shortName||r.athlete.displayName||"Player")+'</span></td>'+labs.map((_,j)=>'<td>'+esc(r.stats[j]??"—")+'</td>').join("")+'</tr>').join("")+'</tbody></table>'}).join("")+'</div>')}
function preLeaders(d,a,b){return '<div class="fb-pregame-leaders">'+[a,b].map(x=>{const leader=footballLeaders(d,x);return '<div class="fb-leader-team">'+teamtitle(team(x))+(leader.length?leader.slice(0,5).map(g=>'<div class="fb-leader">'+photo(g.entry.athlete)+'<div><small>'+esc(g.title)+'</small><b>'+esc(g.entry.athlete.displayName||g.entry.athlete.shortName)+'</b><span>'+esc(g.entry.displayValue??g.entry.value??"—")+'</span></div></div>').join(""):missing("Season leaders not available."))+'</div>'}).join("")+'</div>'}
function overview(c,a,b){const rows=[a,b].map(x=>'<div class="fb-record">'+logo(team(x))+'<div><b>'+esc(full(team(x)))+'</b><span>Season record</span></div><strong>'+esc(record(x))+'</strong></div>'+arr(x.record||x.records).filter(r=>r.type!=="total").slice(0,4).map(r=>'<div class="fb-info-line"><span>'+esc(code(team(x))+" · "+(r.name||r.type))+'</span><strong>'+esc(r.summary||"—")+'</strong></div>').join("")).join("");
 return '<div class="fb-records">'+rows+'<div class="fb-info-line"><span>Kickoff (ET)</span><strong>'+esc(etStartTime(c.date||selected()?.date))+'</strong></div><div class="fb-info-line"><span>Venue</span><strong>'+esc(summary?.gameInfo?.venue?.fullName||c.venue?.fullName||"Not reported")+'</strong></div></div>'}
function injuries(d){const list=arr(d?.injuries).flatMap(x=>arr(x.injuries)).slice(0,12);return list.length?'<div class="fb-injuries">'+list.map(x=>'<div>'+photo(x.athlete)+'<span><b>'+esc(x.athlete?.displayName||"Player")+'</b><small>'+esc(x.details?.type||x.shortComment||"")+'</small></span><strong>'+esc(x.status||"Reported")+'</strong></div>').join("")+'</div>':missing("No injury information available.")}
function recent(d){const all=arr(d?.lastFiveGames);return all.length?'<div class="fb-recent-list">'+all.map(g=>'<div>'+teamtitle(g.team||{})+arr(g.events).slice(0,5).map(e=>'<div class="fb-recent"><span>'+logo(e.opponent||{})+esc(e.opponent?.displayName||e.opponent?.abbreviation||"Opponent")+'</span><b>'+esc((e.gameResult||"")+" "+(e.score||""))+'</b></div>').join("")+'</div>').join("")+'</div>':missing("Recent results are not available.")}
function footballEdges(d,a,b){
 const lowerIsBetter=new Set(["turnovers","fumblesLost","interceptions","totalPenaltiesYards","sacksYardsLost"]);
 const values=footballMetrics(d,team(a).id,team(b).id).map(row=>{
  const parse=value=>{const text=String(value),percent=text.match(/(\d+(?:\.\d+)?)%/);if(percent)return Number(percent[1]);return /^-?\d+(?:\.\d+)?$/.test(text)?Number(text):null};
  const left=parse(row.a),right=parse(row.b);
  if(left===null||right===null)return null;
  const winner=left===right?null:(lowerIsBetter.has(row.k)?(left<right?a:b):(left>right?a:b));
  return {label:row.label,left:row.a,right:row.b,winner,gap:Math.abs(left-right)/Math.max(Math.abs(left),Math.abs(right),1)};
 }).filter(Boolean).sort((left,right)=>right.gap-left.gap).slice(0,4);
 if(!values.length)return missing("Team advantages will appear when comparison statistics are available.");
 return '<div class="fb-pre-edges">'+values.map(row=>'<div><strong>'+esc(row.label)+'</strong><span>'+esc(code(team(a))+' '+row.left+' · '+code(team(b))+' '+row.right)+'</span><b>'+esc(row.winner?code(team(row.winner))+" edge":"Even")+'</b></div>').join("")+'</div>';
}
function footballPlayerMatchup(d,a,b,title){
 const left=footballLeaders(d,a),right=footballLeaders(d,b),primary=[...left,...right].find(item=>item.title===title);
 if(!primary)return missing("Player leaders have not been reported by the provider.");
 const match=(items)=>items.find(item=>item.title.toLowerCase()===primary.title.toLowerCase()),away=match(left),home=match(right);
 const player=(entry,id,side)=>{const athlete=entry?.entry?.athlete;return '<div class="fb-pre-player-side '+side+'">'+(athlete?photo(athlete):'<div class="fb-pre-player-placeholder">?</div>')+'<div><small>'+esc(code(team(id))+' · '+primary.title)+'</small><h3>'+esc(athlete?.displayName||athlete?.shortName||"Player data unavailable")+'</h3><b>'+esc(entry?.entry?.displayValue??entry?.entry?.value??"—")+'</b><p>'+esc(entry?.entry?.summary||"Season leader")+'</p></div></div>'};
 return '<div class="fb-pre-player-duel">'+player(away,a,"away")+'<div class="fb-pre-versus">VS</div>'+player(home,b,"home")+'</div>';
}
function footballLeaderScenes(d,a,b,scene){
 const left=footballLeaders(d,a),right=footballLeaders(d,b);
 const categories=[...new Map(left.filter(item=>right.some(other=>other.title.toLowerCase()===item.title.toLowerCase())).map(item=>[item.title.toLowerCase(),item.title])).values()].slice(0,4);
 if(!categories.length)return [scene("PLAYER MATCHUPS","Team leaders",missing("Player comparisons are not available from the provider."),"leaders-unavailable")];
 const rotate=template%categories.length,ordered=template%2?categories.slice().reverse():categories.slice(rotate).concat(categories.slice(0,rotate));
 const groups=leaderGroupSizes(ordered.length,template,league+"-leaders"),scenes=[];
 let offset=0;
 for(const size of groups){
  const group=ordered.slice(offset,offset+size);
  offset+=size;
  const cards=group.map(title=>{
   const away=left.find(item=>item.title.toLowerCase()===title.toLowerCase())?.entry,home=right.find(item=>item.title.toLowerCase()===title.toLowerCase())?.entry;
   const card=(entry,id)=>'<div><b>'+esc(code(team(id)))+'</b>'+photo(entry?.athlete)+'<strong>'+esc(entry?.athlete?.shortName||entry?.athlete?.displayName||"—")+'</strong><em>'+esc(entry?.displayValue??entry?.value??"—")+'</em></div>';
   return '<article class="fb-pre-player-card"><small>'+esc(title)+'</small><div class="fb-pre-player-card-row">'+card(away,a)+'<span>VS</span>'+card(home,b)+'</div></article>';
  }).join("");
  const title=group.length===ordered.length?"Team leaders":group.join(" & ")+" leaders";
  scenes.push(scene("PLAYER MATCHUPS",title,'<div class="fb-pre-player-grid" style="--matchup-count:'+group.length+'">'+cards+'</div>',"leaders-"+group.join("-")));
 }
 return scenes;
}
function footballSchedule(){
 const events=arr(board?.events).filter(event=>String(event.id)!==game&&ordered(competition(event)).every(item=>item?.team)).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
 if(!events.length)return missing("No other games are listed on today's schedule.");
 return '<div class="fb-pre-schedule">'+events.slice(0,8).map(event=>{const c=competition(event),st=state(c);return '<div><small>'+esc(st==="pre"?etStartTime(event.date):st==="post"?"FINAL":"LIVE")+'</small>'+ordered(c).map(item=>'<span>'+logo(team(item))+'<b>'+esc(code(team(item)))+'</b><strong>'+esc(st==="pre"?record(item):item.score??"—")+'</strong></span>').join("")+'</div>'}).join("")+'</div>';
}
function footballHalftimeScenes(c,d,a,b,cycle){
 const scene=(eyebrow,title,body,key=eyebrow+"-"+title)=>'<article class="fb-pre-scene fb-halftime-scene scene-layout-'+sceneVariant(template,cycle,"football-halftime",key)+'"><div class="fb-pre-scene-heading"><small>'+esc(eyebrow)+'</small><h2>'+esc(title)+'</h2><i></i></div><div class="fb-pre-scene-content">'+body+'</div></article>';
 const [away,home]=ordered(c);
 const quarters=[0,1].map(index=>'<div class="fb-half-quarter"><small>'+esc(index===0?"1ST HALF":"FIRST & SECOND QUARTERS")+'</small><b>'+esc(code(team(away)))+' '+esc(away.linescores?.[index]?.displayValue||away.score||"—")+' — '+esc(code(team(home)))+' '+esc(home.linescores?.[index]?.displayValue||home.score||"—")+'</b></div>').join("");
 const [st] = [state(c)];
 const score='<div class="fb-half-score">'+quarters+'<div class="fb-half-total"><strong>HALFTIME</strong><b>'+esc(code(team(away)))+' '+esc(away.score||"—")+' — '+esc(code(team(home)))+' '+esc(home.score||"—")+'</b></div></div>';
 const scoring=plays(d,a,b,true,2);
 const stats=footballMetrics(d,team(a).id,team(b).id).slice(0,10);
 return [
  scene("FIRST HALF","Halftime score",score),
  scene("SCORING SUMMARY","What happened",scoring),
  scene("HALFTIME STATS","Team totals",metric(d,a,b,stats)),
  scene("PLAYER LEADERS","First-half leaders",preLeaders(d,a,b)),
  scene("GAME-DAY UPDATE","Injury & availability",injuries(d)),
  scene("HEAD-TO-HEAD","Recent matchup",recent(d))
 ];
}
function shiftLeagueDate(day,offset){
 const value=new Date(day+"T12:00:00Z");
 value.setUTCDate(value.getUTCDate()+offset);
 return value.toISOString().slice(0,10);
}
function footballLeagueAroundScenes(scene){
 if(!footballAroundLoaded)return [];
 const recent=footballRecent.slice(0,12),tomorrow=footballTomorrow.slice(0,12);
 const recentPages=Math.max(1,Math.ceil(recent.length/6)),tomorrowPages=Math.max(1,Math.ceil(tomorrow.length/6));
 const scenes=[];
 for(let pageIndex=0;pageIndex<recentPages;pageIndex++){
  const games=recent.slice(pageIndex*6,(pageIndex+1)*6);
  scenes.push(scene("LAST 3 DAYS","Final results · "+(pageIndex+1)+" / "+recentPages, games.length?'<div class="fb-pre-schedule">'+games.map(event=>{const c=competition(event),[away,home]=ordered(c);return '<div><small>FINAL</small>'+[away,home].filter(Boolean).map(item=>'<span>'+logo(team(item))+'<b>'+esc(code(team(item)))+'</b><strong>'+esc(item.score||"—")+'</strong></span>').join("")+'</div>'}).join("")+'</div>':missing("No completed games found in the last 3 days.")));
 }
 for(let pageIndex=0;pageIndex<tomorrowPages;pageIndex++){
  const games=tomorrow.slice(pageIndex*6,(pageIndex+1)*6);
  scenes.push(scene("TOMORROW","Upcoming games · "+(pageIndex+1)+" / "+tomorrowPages, games.length?'<div class="fb-pre-schedule">'+games.map(event=>{const c=competition(event),[away,home]=ordered(c);return '<div><small>'+esc(etStartTime(event.date||c.date))+'</small>'+[away,home].filter(Boolean).map(item=>'<span>'+logo(team(item))+'<b>'+esc(code(team(item)))+'</b><strong>'+esc(record(item))+'</strong></span>').join("")+'</div>'}).join("")+'</div>':missing("No games scheduled for tomorrow.")));
 }
 return scenes;
}
async function loadFootballAroundLeague(){
 if(footballAroundBusy||stopped)return;
 footballAroundBusy=true;
 const anchor=/^\d{4}-\d{2}-\d{2}$/.test(date)?date:dayET();
 const recentDates=[3,2,1].map(offset=>shiftLeagueDate(anchor,-offset)),tomorrowDate=shiftLeagueDate(anchor,1);
 const days=[...recentDates,tomorrowDate];
 const results=await Promise.allSettled(days.map(day=>loadLeagueBoard(day,league)));
 footballRecent=[];footballTomorrow=[];
 for(let i=0;i<3;i++)if(results[i].status==="fulfilled")footballRecent.push(...arr(results[i].value.events));
 if(results[3].status==="fulfilled")footballTomorrow=arr(results[3].value.events);
 footballRecent=[...new Map(footballRecent.filter(event=>state(competition(event))==="post").map(event=>[String(event.id),event])).values()].sort((a,b)=>Date.parse(b.date||competition(b).date)-Date.parse(a.date||competition(a).date)).slice(0,12);
 footballTomorrow=[...new Map(footballTomorrow.filter(event=>state(competition(event))==="pre").map(event=>[String(event.id),event])).values()].sort((a,b)=>Date.parse(a.date||competition(a).date)-Date.parse(b.date||competition(b).date)).slice(0,12);
 footballAroundLoaded=true;footballAroundBusy=false;
 if(comp()&&showPregameInfo(comp()))refreshPregame(false);
 if(!stopped)footballAroundTimer=setTimeout(loadFootballAroundLeague,60000);
}
function startFootballAroundLeague(){if(footballAroundStarted)return;footballAroundStarted=true;void loadFootballAroundLeague()}
function preScenes(c,d,a,b,cycle){
 const scene=(eyebrow,title,body,key=eyebrow+"-"+title)=>'<article class="fb-pre-scene scene-layout-'+sceneVariant(template,cycle,"football-pregame",key)+'"><div class="fb-pre-scene-heading"><small>'+esc(eyebrow)+'</small><h2>'+esc(title)+'</h2><i></i></div><div class="fb-pre-scene-content">'+body+'</div></article>';
 const stats=footballMetrics(d,team(a).id,team(b).id),statScenes=Array.from({length:Math.ceil(stats.length/4)},(_,index)=>scene("TEAM COMPARISON · "+(index+1),"Season statistics",metric(d,a,b,stats.slice(index*4,index*4+4))));
 return [
  scene("MATCHUP OVERVIEW","Season context",overview(c,a,b)),
  scene("RECENT RESULTS","Last games",recent(d)),
  ...footballLeaderScenes(d,a,b,scene),
  scene("TEAM STRENGTHS & GAPS","Statistical edges",footballEdges(d,a,b)),
  ...statScenes,
  scene("GAME-DAY UPDATE","Availability",injuries(d)),
  scene("AROUND THE LEAGUE","Today's other games",footballSchedule()),
  ...footballLeagueAroundScenes(scene)
 ];
}
function preView(c,d,a,b){
 const halftime=isHalftime(c),phase=halftime?"football-halftime":"pregame",build=cycle=>halftime?footballHalftimeScenes(c,d,a,b,cycle):preScenes(c,d,a,b,cycle),baseline=build(0),cycle=Math.floor(preSegmentIndex/Math.max(1,baseline.length)),items=cycle?build(cycle):baseline,deckCycle=Math.floor(preSegmentIndex/items.length),scenes=shuffledSceneDeck(items,template,deckCycle,phase),index=preSegmentIndex%scenes.length;
 return {scene:scenes[index],progress:scenes.map((_,i)=>'<span class="'+(i===index?"active":"")+'"></span>').join("")};
}
function refreshPregame(animate=true){
 const c=comp(),[a,b]=ordered(c);
 if(!c||!showPregameInfo(c)||!a?.team||!b?.team)return;
 const current=stage.querySelector(".fb-pre-current"),progress=stage.querySelector(".fb-pre-progress");
 if(!current||!progress)return;
 const view=preView(c,summary||{},a,b);
 if(animate){current.classList.remove("fb-pre-enter");void current.offsetWidth}
 current.innerHTML=view.scene;
 if(animate)current.classList.add("fb-pre-enter");
 progress.innerHTML=view.progress;
}
function refreshTicker(){
 const current=stage.querySelector(".fb-ticker"),markup=ticker();
 if(current&&markup){const wrapper=document.createElement("div");wrapper.innerHTML=markup;current.replaceWith(wrapper.firstElementChild)}
 else if(current)current.remove();
 else if(markup)render();
}
function updatePreCountdown(){
 const c=comp(),clock=stage.querySelector(".fb-clock .tip");
 if(c&&clock&&state(c)==="pre")clock.textContent=pregameCountdown(c.date||selected()?.date);
}
function render(){const c=comp(),[a,b]=ordered(c);if(!a?.team||!b?.team){stage.innerHTML='<div class="fb-empty"><strong>FLAGGED OUT</strong><p>Waiting for game data. Retrying automatically…</p></div>';return}const d=summary||{},st=state(c),showInfo=showPregameInfo(c);setTheme(team(a),team(b));document.title="Flagged Out | "+label+" | "+code(team(a))+" vs "+code(team(b));
 const liveCards=[field(d,a,b),panel("Latest plays","NEWEST FIRST",plays(d,a,b)),playerBoxes(d,a,b),panel("Scoring summary","Points reported",plays(d,a,b,true),"fb-scoring-panel"),panel("Team comparison","GAME TOTALS",metric(d,a,b))];
 const view=showInfo?preView(c,d,a,b):null;
 const liveBody='<div class="fb-body fb-live-grid fb-layout-'+(template%4)+'"><div class="fb-col">'+liveCards[0]+liveCards[1]+'</div><div class="fb-col">'+liveCards[2]+'</div><div class="fb-col">'+liveCards[3]+liveCards[4]+'</div></div>';
 const body=showInfo?'<div class="fb-pre-show fb-layout-'+(template%4)+'"><div class="fb-pre-current fb-pre-enter">'+view.scene+'</div><div class="fb-pre-progress">'+view.progress+'</div></div>':liveBody;
 stage.innerHTML=top(c,a,b)+ticker()+body+'<div class="fb-footer"><span>FLAGGED OUT · INDEPENDENT '+label+' COVERAGE</span><span>Data, logos & photos: ESPN / respective rights holders</span><span id="fb-stamp">'+(failed?"STALE · LAST KNOWN DATA":updated?"Data checked "+etTime(updated):"Waiting for data")+'</span></div>'}
async function poll(){if(stopped)return;let start=Date.now();try{
 const d=await loadLeagueSummary(game,league);if(!competition(d))throw Error("No summary");
 summary=d;updated=Date.now();failed=false;backoff=0;render();
 const ps=footballPlays(d),recovered=failed;audio.observe({...d,plays:ps},{recovered});
 const key=JSON.stringify([competition(d)?.status,competition(d)?.competitors?.map(t=>[t.score,t.linescores]),ps.at(-1)?.id,ps.at(-1)?.text,ps.length,d.boxscore,d.drives?.current?.description,d.situation]);
 if(showPregameInfo(competition(d)))startFootballAroundLeague();
 if(key!==signature||recovered){signature=key;if(showPregameInfo(competition(d)))refreshPregame(false);else render()}
 else{const s=document.getElementById("fb-stamp");if(s)s.textContent="Data checked "+etTime(updated)}
}catch{failed=true;backoff++;if(showPregameInfo(comp()))refreshPregame(false);else render()}
 finally{if(!stopped)gameTimer=setTimeout(poll,backoff?Math.min(60000,Math.max(10000,interval*1000*2**Math.min(backoff,4))):Math.max(1000,interval*1000-(Date.now()-start)))}}
async function pollBoard(){if(stopped)return;try{const d=await loadLeagueBoard(date,league);if(Array.isArray(d.events)){board=d;refreshTicker()}}catch{}finally{if(!stopped)boardTimer=setTimeout(pollBoard,BOARD_INTERVAL_MS)}}
if(!/^\d{1,15}$/.test(game))stage.innerHTML='<div class="fb-empty"><strong>FLAGGED OUT</strong><p>Open the studio and select a '+label+' matchup.</p></div>';else{void poll();void pollBoard();clockTimer=setInterval(updatePreCountdown,1000);pregameTimer=setInterval(()=>{if(comp()&&showPregameInfo(comp())){preSegmentIndex++;refreshPregame()}},SCENE_INTERVAL_MS);rotateTimer=setInterval(()=>{if(comp()){page++;tickerPage++;if(showPregameInfo(comp()))refreshTicker();else render()}},TICKER_INTERVAL_MS)}addEventListener("pagehide",()=>{stopped=true;clearTimeout(gameTimer);clearTimeout(boardTimer);clearTimeout(footballAroundTimer);clearInterval(rotateTimer);clearInterval(clockTimer);clearInterval(pregameTimer);audio.stop()});
