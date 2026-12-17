import {dayET,esc,teamCode,safeLogo,safePhoto,img,color,pale,fetchJson,loadSummary,loadBoard,competition,ordered,state,record,etStartTime,listRows,statsFor,statValue} from "./data.js?v=29";
import {createAudioPlayer,audioSettings} from "./audio.js";
import {arrangeTemplate,selectBroadcastTemplate,shuffledSceneDeck,sceneVariant,leaderGroupSizes} from "./template.js?v=28";
import {pregameCountdown} from "./countdown.js?v=29";
const $=document.getElementById("stage"),q=new URLSearchParams(location.search),sample=["pre","live","halftime"].includes(q.get("sample"))?q.get("sample"):null;
const game=q.get("game")||"",date=/^\d{4}-\d{2}-\d{2}$/.test(q.get("date")||"")?q.get("date"):dayET(),refresh=q.get("v")==="2"&&[5,10,20,30].includes(+q.get("interval"))?+q.get("interval"):5;
const showCourt=q.get("court")!=="0",showTicker=q.get("ticker")!=="0",density=["starters","compact"].includes(q.get("density"))?q.get("density"):"full";
const SCENE_INTERVAL_MS=12000,TICKER_INTERVAL_MS=12000,AROUND_LEAGUE_INTERVAL_MS=60000;
let summary,board,updated=null,changedAt=null,failed=false,busy=false,lastPlay=null,timerBoard=null,timerGame=null,timerPage=null,failures=0,lastSig="",boardSig="",virtualW=1920,virtualH=1080,portrait=false,pageIndex=0,tickerIndex=0,preSegmentIndex=0,lastPageCycle=Date.now(),lastTickerCycle=Date.now(),lastPreCycle=Date.now(),stopped=false;
let recentResults=[],tomorrowGames=[],aroundLeagueFailures=[],aroundLeagueDays=[],aroundLeagueLoaded=false,aroundLeagueBusy=false,aroundLeagueStarted=false,aroundLeagueTimer=null,tomorrowDate="",leagueLeaders=[];
const isPreview=q.get("preview")==="1"||window.top!==window.self;
const template=selectBroadcastTemplate(game?"nba:"+game:"",isPreview),variant=template%4;
// Embedded studio previews are intentionally silent; the dedicated OBS page
// gets its own audio settings in the URL, so it needs no shared browser storage.
const audioButton=document.getElementById("audio-unlock");
const matchAudio=createAudioPlayer({settings:audioSettings(q),preview:isPreview,
 onBlocked:()=>{if(!isPreview)audioButton.hidden=false},
 onReady:()=>{audioButton.hidden=true},
 onError:()=>{audioButton.hidden=false;audioButton.textContent="Retry match audio"}});
audioButton.onclick=async()=>{audioButton.disabled=true;try{const ok=await matchAudio.unlock();if(ok)audioButton.hidden=true;}finally{audioButton.disabled=false}};
void matchAudio.start();

function scale(){portrait=innerWidth<760;document.body.classList.toggle("portrait",portrait);let factor=portrait?1:Math.min(innerWidth/1920,innerHeight/1050);virtualW=(portrait?document.documentElement.clientWidth:innerWidth)/factor;virtualH=innerHeight/factor;$.style.zoom=factor;$.style.width=portrait?"100%":virtualW+"px";$.style.height=portrait?"auto":virtualH+"px";$.style.transform="none";}
addEventListener("resize",()=>{scale();if(summary)render()});scale();
const logo=(t,cl="logo")=>img(safeLogo(t),cl,t?.abbreviation);
const photo=(a,cl="headshot")=>img(safePhoto(a),cl,a?.displayName||a?.shortName);
const notAvailable=(s="Not available from the provider.")=>'<div class="missing">'+esc(s)+'</div>';
function isHalftime(c){if(state(c)!=="in")return false;const status=c?.status||{},details=[status.type?.description,status.type?.detail,status.type?.shortDetail].filter(Boolean).join(" ");return /half[\s-]*time/i.test(details)||(Number(status.period)===2&&/^(?:0:00|00:00)$/.test(status.displayClock||""))}
const showPregameInfo=c=>state(c)==="pre"||isHalftime(c);
function panel(title,subtitle,body,cls="fill"){return '<section class="panel '+cls+'"><header class="panelHead">'+esc(title)+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+'</header>'+body+'</section>'}
function columns(layout){return layout.map(group=>'<div class="column">'+group.join("")+'</div>').join("")}
function compTeam(d,id){return ordered(competition(d)).find(t=>String(t?.team?.id)===String(id))?.team||{}}
function statPair(d,a,b,key){return [statValue(d,a,key),statValue(d,b,key)]}
function scorebar(c,d){
 const [away,home]=ordered(c),st=state(c),time=st==="pre"?(sample?etStartTime(c.date):pregameCountdown(c.date)):c.status?.displayClock||"—";
 const homeAwayTeam=(x,side)=>'<div class="teamhead '+(side?"home":"")+'">'+logo(x.team)+'<div><h1>'+esc(x.team.name||x.team.displayName)+'</h1><p>'+esc(x.team.location||"")+' · '+esc(record(x))+'</p></div>'+(st==="pre"?"":'<div class="scoreval">'+esc(x.score??"—")+'</div>')+'</div>';
 const ls=[away.linescores||[],home.linescores||[]];let cols=Math.max(4,ls[0].length,ls[1].length);let qtr=st==="pre"?"":'<table class="quartertable"><thead><tr><th></th>'+Array.from({length:cols},(_,i)=>'<th>'+(i<4?i+1:"OT"+(i-3))+'</th>').join("")+'<th>T</th></tr></thead><tbody>'+[away,home].map((x,i)=>'<tr><td>'+esc(teamCode(x.team.abbreviation))+'</td>'+Array.from({length:cols},(_,k)=>'<td>'+esc(ls[i][k]?.displayValue??ls[i][k]?.value??"–")+'</td>').join("")+'<td>'+esc(x.score??"—")+'</td></tr>').join("")+'</tbody></table>';
 const status=c.status?.type?.description||"Scheduled",period=c.status?.period,periodText=isHalftime(c)?"HALFTIME":st==="in"&&period?("Q"+period+" · "+status):status;
 const middle='<div class="clockbox"><div class="statusline">'+esc(st==="pre"?"TIP-OFF IN":st==="post"?"FINAL":periodText.toUpperCase())+'</div><div class="'+(st==="pre"?"preTip":"clock")+'">'+esc(st==="post"?"FINAL":time)+'</div>'+(st==="pre"?'<div class="arena">'+esc(d.gameInfo?.venue?.fullName||"")+'</div>':qtr)+'</div>';
 return '<div class="scorebar">'+homeAwayTeam(away,0)+middle+homeAwayTeam(home,1)+'</div>';
}
function otherGames(){if(!showTicker)return "";let all=(board?.events||[]).filter(e=>String(e.id)!==String(game||summary?.header?.id));const capacity=portrait?Math.max(2,Math.floor(virtualW/150)):Math.max(4,Math.min(12,Math.floor(virtualW/227)));let maxStart=Math.max(0,all.length-capacity),numPages=Math.max(1,Math.ceil(all.length/capacity)),from=Math.min(maxStart,(tickerIndex%numPages)*capacity);let take=all.slice(from,from+capacity);if(!take.length)return "";
 return '<div class="ticker">'+take.map(e=>{let c=competition(e),[a,b]=ordered(c);if(!a||!b)return "";let s=state(c);const label=s==="pre"?etStartTime(e.date):s==="post"?"FINAL":'Q'+(c.status?.period||"")+" · "+(c.status?.displayClock||"");return '<div class="tickerItem"><div class="smallStatus '+esc(s)+'">'+esc(label)+'</div><span>'+logo(a.team,"")+' '+esc(teamCode(a.team.abbreviation))+'</span><b>'+esc(s==="pre"?record(a):a.score)+'</b><span>'+logo(b.team,"")+' '+esc(teamCode(b.team.abbreviation))+'</span><b>'+esc(s==="pre"?record(b):b.score)+'</b></div>'}).join("")+'</div>'
}
const preMetrics=[["avgPoints","Points / game"],["avgPointsAgainst","Points allowed"],["fieldGoalPct","Field goal %"],["threePointFieldGoalPct","3-point %"],["avgRebounds","Rebounds"],["avgAssists","Assists"],["avgBlocks","Blocks"],["avgSteals","Steals"],["avgTeamTurnovers","Team turnovers"],["avgTotalTurnovers","Total turnovers"]];
const liveMetrics=[["fieldGoalPct","Field goal %"],["threePointFieldGoalPct","3-point %"],["freeThrowPct","Free throw %"],["totalRebounds","Rebounds"],["offensiveRebounds","Off. rebounds"],["defensiveRebounds","Def. rebounds"],["assists","Assists"],["steals","Steals"],["blocks","Blocks"],["totalTurnovers","Turnovers"],["fastBreakPoints","Fast break points"],["pointsInPaint","Points in paint"],["fouls","Fouls"],["largestLead","Largest lead"],["leadChanges","Lead changes"]];
function metricList(d,a,b,defs){let found=defs.filter(([k])=>statPair(d,a,b,k).some(v=>v!=="—"));if(!found.length)return notAvailable("Team statistics are not yet available.");
 return '<div class="metriclist">'+found.map(([k,label])=>{let [x,y]=statPair(d,a,b,k);let n=Number(x),m=Number(y),ratio=Number.isFinite(n)&&Number.isFinite(m)&&n+m>0?100*n/(n+m):50;let suff=/Pct$/.test(k)?"%":"";return '<div class="metricrow"><div>'+esc(x)+(x!=="—"?suff:"")+'</div><div class="metricname">'+esc(label)+'<div class="comparebar"><b style="width:'+ratio+'%;background:var(--a)"></b><b style="flex:1;background:var(--b)"></b></div></div><div>'+esc(y)+(y!=="—"?suff:"")+'</div></div>'}).join("")+'</div>';
}
function leaders(d,a,b,pre=true){let categories=[["pointsPerGame","points","POINTS"],["reboundsPerGame","rebounds","REBOUNDS"],["assistsPerGame","assists","ASSISTS"]];let group=id=>(d.leaders||[]).find(x=>String(x.team?.id)===String(id));let rows=categories.map(([p,l,label])=>{let leader=(id,side)=>{let g=group(id),cat=g?.leaders?.find(x=>x.name===(pre?p:l));let v=cat?.leaders?.[0],a=v?.athlete;if(!v)return '<div class="leader '+(side?"home":"")+'">—</div>';return '<div class="leader '+(side?"home":"")+'">'+photo(a)+"<div><b>"+esc(v.displayValue??"—")+"</b><strong>"+esc(a?.shortName||a?.displayName||"—")+"</strong><p>"+esc(v.summary||v.mainStat?.label||"")+"</p></div></div>"};return '<div class="leadrow">'+leader(a,0)+'<div class="category">'+label+'</div>'+leader(b,1)+'</div>'}).join("");return '<div>'+rows+'</div>'}
function injuryList(d,a,b){let groups=[a,b].map(id=>({team:compTeam(d,id),injuries:(d.injuries||[]).find(x=>String(x.team?.id)===String(id))?.injuries}));return '<div class="injuryList">'+groups.map(g=>'<div class="teamtitle">'+logo(g.team,"")+' '+esc(g.team.displayName||g.team.abbreviation)+'</div>'+(g.injuries?.length?g.injuries.slice(0,6).map(x=>'<div class="injury">'+photo(x.athlete)+'<div><strong>'+esc(x.athlete?.displayName||x.athlete?.shortName)+'</strong><p>'+esc([x.details?.type,x.details?.location].filter(Boolean).join(" · ")||"Status reported")+(x.details?.returnDate?' · '+esc(x.details.returnDate):"")+'</p></div><div class="injstatus">'+esc(x.status||"—")+'</div></div>').join(""):'<div class="missing">'+(g.injuries?"No injuries listed.":"No injury report available.")+'</div>')).join("")+'</div>'}
function recent(d,a,b){let g=[a,b].map(id=>({team:compTeam(d,id),rows:(d.lastFiveGames||[]).find(x=>String(x.team?.id)===String(id))?.events||[]}));return '<div class="recentgrid">'+g.map(x=>'<div class="recentteam"><strong>'+logo(x.team,"")+' '+esc(teamCode(x.team.abbreviation))+'</strong>'+(x.rows.length?x.rows.slice(0,5).map(v=>'<div class="result"><span class="'+(v.gameResult==="W"?"win":"loss")+'">'+esc(v.gameResult||"—")+'</span><span class="opponent">'+esc(v.opponent?.abbreviation||v.opponent?.displayName||v.atVs||"Previous game")+'</span><b>'+esc(v.score||"—")+'</b></div>').join(""):notAvailable("Recent games unavailable."))+'</div>').join("")+'</div>'}
function matchupRead(d,a,b,pre){let ta=compTeam(d,a),tb=compTeam(d,b),defs=pre?[["avgPoints","points per game"],["avgRebounds","rebounds per game"],["avgAssists","assists per game"]]:[["totalRebounds","rebounds"],["pointsInPaint","points in the paint"],["assists","assists"],["fastBreakPoints","fast-break points"]];let sentences=[];for(let [key,label] of defs){let [v,w]=statPair(d,a,b,key),x=Number(v),y=Number(w);if(v==="—"||w==="—"||!Number.isFinite(x)||!Number.isFinite(y))continue;if(x===y)sentences.push("The teams are level in "+label+".");else {let win=x>y?ta:tb;sentences.push(win.name+" "+(pre?"average":"lead with")+" "+(x>y?v:w)+" "+label+" vs. "+(x>y?w:v)+".")}}return '<div class="narrative">'+(sentences.length?sentences.slice(0,3).map(x=>'<div style="margin-bottom:7px">'+esc(x)+'</div>').join(""):"Waiting for matchup data.")+'</div>'}
function splitStats(d,a,b){let [away,home]=ordered(competition(d));let rows=[away,home];return '<div class="extraform">'+rows.map(x=>{let r=x?.record||x?.records||[],homeRecord=r.find(v=>v.type==="home")?.summary,roadRecord=r.find(v=>v.type==="road"||v.type==="away")?.summary,conf=r.find(v=>v.type==="vsconf")?.summary;let group=(d.standings?.groups||[]).find(g=>g.standings?.entries?.some(y=>String(y.id)===String(x?.team?.id))),entries=group?.standings?.entries||[],stand=entries.find(y=>String(y.id)===String(x?.team?.id)),rank=entries.findIndex(y=>String(y.id)===String(x?.team?.id))+1,stat=n=>stand?.stats?.find(v=>v.name===n)?.displayValue;return '<div>'+esc(teamCode(x.team.abbreviation))+' · RECORD<b>'+esc(record(x))+'</b>'+esc(group?.divisionHeader?group.divisionHeader+" · #"+rank:"")+'<br>'+esc(homeRecord?"Home "+homeRecord:roadRecord?"Away "+roadRecord:"")+'<br>'+esc(conf?"Conf. "+conf:"")+' · '+esc(stat("gamesBehind")!==undefined?"GB "+stat("gamesBehind"):"")+'</div>'}).join("")+'</div>'}
function teamEdges(d,a,b){
 const lowerIsBetter=new Set(["avgPointsAgainst","avgTeamTurnovers","avgTotalTurnovers"]);
 const rows=preMetrics.map(([key,label])=>{
  const [left,right]=statPair(d,a,b,key),x=Number(String(left).replace("%","")),y=Number(String(right).replace("%",""));
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  const difference=Math.abs(x-y),scale=Math.max(Math.abs(x),Math.abs(y),1);
  const winner=x===y?"Even":(lowerIsBetter.has(key)?(x<y?a:b):(x>y?a:b));
  return {label,left,right,winner,gap:difference/scale};
 }).filter(Boolean).sort((x,y)=>y.gap-x.gap).slice(0,4);
 if(!rows.length)return notAvailable("Team comparison will appear when season statistics are available.");
 return '<div class="pregame-edges">'+rows.map(x=>'<div><strong>'+esc(x.label)+'</strong><span>'+esc(teamCode(compTeam(d,a).abbreviation))+' '+esc(x.left)+' · '+esc(teamCode(compTeam(d,b).abbreviation))+' '+esc(x.right)+'</span><b>'+esc(x.winner==="Even"?"Even":teamCode(compTeam(d,x.winner).abbreviation)+" edge")+'</b></div>').join("")+'</div>';
}
function playerLeader(d,id,key){const group=(d.leaders||[]).find(x=>String(x.team?.id)===String(id)),category=group?.leaders?.find(x=>x.name===key);return category?.leaders?.[0]}
function playerMatchup(d,a,b,key,label){
 const best=id=>playerLeader(d,id,key);
 const card=(id,side)=>{const team=compTeam(d,id),leader=best(id),athlete=leader.athlete;return '<div class="pregame-player-side '+side+'">'+photo(athlete)+'<div class="pregame-player-info"><small>'+esc(teamCode(team.abbreviation))+' · '+esc(label)+'</small><h3>'+esc(athlete.displayName||athlete.shortName)+'</h3><b>'+esc(leader.displayValue??"—")+'</b><p>'+esc(leader.summary||leader.mainStat?.label||"Season leader")+'</p></div></div>'};
 return '<div class="pregame-player-duel">'+card(a,"away")+'<div class="pregame-versus">VS</div>'+card(b,"home")+'</div>';
}
function playerMatchupScenes(d,a,b,makeScene){
 const categories=[
  ["pointsPerGame","PTS","Points"],
  ["reboundsPerGame","REB","Rebounds"],
  ["assistsPerGame","AST","Assists"],
  ["blocksPerGame","BLK","Blocks"],
  ["stealsPerGame","STL","Steals"]
 ].filter(([key])=>playerLeader(d,a,key)?.athlete&&playerLeader(d,b,key)?.athlete).slice(0,4);
 if(!categories.length)return [makeScene("player","PLAYER MATCHUPS","Team leaders",notAvailable("Player comparisons are not available from the provider."),"leaders-unavailable")];
 const rotate=template%categories.length,ordered=template%2?categories.slice().reverse():categories.slice(rotate).concat(categories.slice(0,rotate));
 const groups=leaderGroupSizes(ordered.length,template,"nba-leaders"),scenes=[];
 let offset=0;
 for(const size of groups){
  const group=ordered.slice(offset,offset+size);
  offset+=size;
  const cards=group.map(([key,label,title])=>{
   const left=playerLeader(d,a,key),right=playerLeader(d,b,key),ta=compTeam(d,a),tb=compTeam(d,b);
   return '<article class="pregame-player-card"><small>'+esc(title)+' leaders</small><div class="pregame-player-card-row"><div>'+photo(left.athlete)+'<b>'+esc(teamCode(ta.abbreviation))+'</b><strong>'+esc(left.athlete.shortName||left.athlete.displayName)+'</strong><em>'+esc(left.displayValue??"—")+' '+esc(label)+'</em></div><span>VS</span><div>'+photo(right.athlete)+'<b>'+esc(teamCode(tb.abbreviation))+'</b><strong>'+esc(right.athlete.shortName||right.athlete.displayName)+'</strong><em>'+esc(right.displayValue??"—")+' '+esc(label)+'</em></div></div></article>';
  }).join("");
  const names=group.map(([, ,title])=>title);
  const title=group.length===ordered.length?"Team leaders":names.join(" & ")+" leaders";
  scenes.push(makeScene("player","PLAYER MATCHUPS",title,'<div class="pregame-player-grid" style="--matchup-count:'+group.length+'">'+cards+'</div>',"leaders-"+group.map(([key])=>key).join("-")));
 }
 return scenes;
}
function scheduleScene(){
 const events=(board?.events||[]).filter(event=>String(event.id)!==String(game)).map(event=>({event,competition:competition(event)})).filter(item=>item.competition).sort((left,right)=>Date.parse(left.event.date)-Date.parse(right.event.date));
 if(!events.length)return notAvailable("No other games are listed on today's schedule.");
 return '<div class="pregame-schedule-grid">'+events.slice(0,8).map(({event,competition:c})=>{const [away,home]=ordered(c),status=state(c),when=status==="pre"?etStartTime(event.date):status==="post"?"FINAL":(c.status?.period?"Q"+c.status.period+" · ":"")+(c.status?.displayClock||"LIVE");return '<div class="pregame-schedule-item"><small>'+esc(when)+'</small><div>'+logo(away.team)+'<strong>'+esc(teamCode(away.team.abbreviation))+'</strong><b>'+esc(status==="pre"?record(away):away.score??"—")+'</b></div><div>'+logo(home.team)+'<strong>'+esc(teamCode(home.team.abbreviation))+'</strong><b>'+esc(status==="pre"?record(home):home.score??"—")+'</b></div></div>'}).join("")+'</div>';
}
function halftimeQuarterScore(d,a,b){
 const [away,home]=ordered(competition(d));
 const quarters=[1,2].map(index=>'<div class="pregame-half-quarter"><small>'+esc(index===1?"1ST QUARTER":"2ND QUARTER")+'</small><b>'+esc(teamCode(away.team.abbreviation))+' '+esc(away.linescores?.[index-1]?.displayValue??"—")+' — '+esc(teamCode(home.team.abbreviation))+' '+esc(home.linescores?.[index-1]?.displayValue??"—")+'</b></div>').join("");
 return '<div class="pregame-half-score">'+quarters+'<div class="pregame-half-total"><strong>HALFTIME</strong><b>'+esc(teamCode(away.team.abbreviation))+' '+esc(away.score??"—")+' — '+esc(teamCode(home.team.abbreviation))+' '+esc(home.score??"—")+'</b></div></div>';
}
function halftimeScoring(d,a,b){
 const firstHalf=(d.plays||[]).filter(play=>Number(play.period?.number||play.period||0)<=2).filter(play=>play.scoringPlay||play.scoreValue).slice(-8).reverse();
 if(!firstHalf.length)return notAvailable("Scoring plays have not been reported for the first half.");
 return '<div class="pregame-half-events">'+firstHalf.map(play=>'<div><small>'+esc(play.period?.number?"Q"+play.period.number:"")+' '+esc(play.clock?.displayValue||"")+'</small><strong>'+esc(play.awayScore??"")+"-"+esc(play.homeScore??"")+'</strong><p>'+esc(play.text||play.shortText||play.type?.text||"Scoring play")+'</p></div>').join("")+'</div>';
}
function halftimePlayers(d,a,b){
 const categories=[["pointsPerGame","POINTS"],["reboundsPerGame","REB"],["assistsPerGame","AST"]];
 return '<div class="pregame-player-duel-half">'+categories.map(([key,label])=>{
  const left=playerLeader(d,a,key),right=playerLeader(d,b,key);
  if(!left?.athlete&&!right?.athlete)return "";
  return '<div class="pregame-half-player-row"><small>'+esc(label)+' LEADER</small>'+[left,right].filter(entry=>entry?.athlete).map(entry=>'<div><b>'+esc(entry.athlete.shortName||entry.athlete.displayName)+'</b><strong>'+esc(entry.displayValue??"—")+'</strong></div>').join("")+'</div>';
 }).join("")+'</div>';
}
function halftimeScenes(d,a,b,cycle){
 const makeScene=(type,eyebrow,title,body,key=type+"-"+title)=>'<article class="pregame-scene pregame-'+type+' scene-layout-'+sceneVariant(template,cycle,"halftime",key)+'"><div class="pregame-scene-heading"><small>'+esc(eyebrow)+'</small><h2>'+esc(title)+'</h2><i></i></div><div class="pregame-scene-content">'+body+'</div></article>';
 return [
  makeScene("halftime","FIRST HALF","Halftime score",halftimeQuarterScore(d,a,b)),
  makeScene("halftime-events","SCORING SUMMARY","What happened",halftimeScoring(d,a,b)),
  makeScene("stats","HALFTIME STATS","Team totals",metricList(d,a,b,liveMetrics.filter(([key])=>["totalRebounds","assists","steals","blocks","totalTurnovers","pointsInPaint","fastBreakPoints","largestLead","leadChanges","fouls"].includes(key)).slice(0,10))),
  makeScene("halftime-player","PLAYER LEADERS","First-half leaders",leaders(d,a,b,true)),
  makeScene("availability","GAME-DAY UPDATE","Injury & availability",injuryList(d,a,b)),
  makeScene("insight","GAME STORY","Where the lead changed",matchupRead(d,a,b,false)),
  makeScene("half-series","HEAD-TO-HEAD","Season series",'<div class="seriesbox"><b>'+esc((d.seasonseries||[])[0]?.summary||"No series data")+'</b><p>'+esc((d.seasonseries||[])[0]?.description||"Regular-season matchup")+'</p></div>')
 ];
}
function shiftDate(day,offset){const value=new Date(day+"T12:00:00Z");value.setUTCDate(value.getUTCDate()+offset);return value.toISOString().slice(0,10)}
function gameDateLabel(date){const value=/^\d{4}-\d{2}-\d{2}$/.test(date||"")?date:date?dayET(date):"";return value?value.slice(5).replace("-","/"):"Date unavailable"}
function weeklyResultCard(event){
 const c=competition(event),[away,home]=ordered(c),awayScore=Number(away?.score),homeScore=Number(home?.score);
 if(!away?.team||!home?.team||!Number.isFinite(awayScore)||!Number.isFinite(homeScore))return "";
 const margin=Math.abs(awayScore-homeScore),winner=awayScore===homeScore?"Tied game":teamCode((awayScore>homeScore?away:home).team.abbreviation)+" won by "+margin;
 const row=(competitor,score,isWinner)=>'<div class="pregame-week-team '+(isWinner?"winner":"")+'">'+logo(competitor.team)+'<strong>'+esc(teamCode(competitor.team.abbreviation))+'</strong><b>'+esc(score)+'</b></div>';
 return '<article class="pregame-week-game"><small>'+esc(gameDateLabel(c.date||event.date))+'</small>'+row(away,awayScore,awayScore>homeScore)+row(home,homeScore,homeScore>awayScore)+'<strong class="pregame-week-winner">'+esc(winner)+'</strong></article>';
}
function notableFinals(){
 const sorted=[...recentResults].map(event=>{const c=competition(event),[away,home]=ordered(c),a=Number(away?.score),h=Number(home?.score);if(!Number.isFinite(a)||!Number.isFinite(h))return null;return {event,c,away,home,margin:Math.abs(a-h),winner:a>h?away:home,loser:a>h?home:away}}).filter(Boolean).sort((a,b)=>b.margin-a.margin).slice(0,5);
 if(!sorted.length)return notAvailable("No notable completed games are available.");
 return '<div class="pregame-notable-grid">'+sorted.map((item,index)=>'<article class="pregame-notable-card"><small>#'+(index+1)+' · '+esc(gameDateLabel(item.c.date||item.event.date))+' · '+item.margin+' PT WIN</small><div>'+logo(item.winner.team)+'<strong>'+esc(teamCode(item.winner.team.abbreviation))+'</strong><b>'+esc(item.winner.score)+' — '+esc(item.loser.score)+'</b><span>'+esc(teamCode(item.loser.team.abbreviation))+'</span></div></article>').join("")+'</div>';
}
function conferenceStandings(d){
 const groups=d.standings?.groups||[];
 const conferences=["Eastern Conference","Western Conference"];
 return '<div class="pregame-conference-grid">'+conferences.map(conference=>{
  const entries=[];
  for(const group of groups.filter(g=>g.conferenceHeader===conference)){
   for(const entry of group.standings?.entries||[]){
    const wins=Number(entry.stats?.find(s=>s.name==="wins")?.value),losses=Number(entry.stats?.find(s=>s.name==="losses")?.value);
    if(!entry.id)return;
    entries.push({entry,wins:Number.isFinite(wins)?wins:0,losses:Number.isFinite(losses)?losses:0});
   }
  }
  entries.sort((a,b)=>(b.wins/(b.wins+b.losses||1))-(a.wins/(a.wins+a.losses||1)));
  const top=entries.slice(0,8);
  return '<section><header>'+esc(conference)+'</header>'+top.map((item,index)=>{const teamLogoUrl=(item.entry.logo||[]).find(x=>x.href)?.href;const team={abbreviation:teamLogoUrl?.match(/\/([^/]+)\.png$/)?.[1]?.toUpperCase()||item.entry.team||"—",logo:teamLogoUrl};return '<div><span>'+esc(index+1)+'</span>'+img(safeLogo(team),"")+'<strong>'+esc(teamCode(team.abbreviation))+'</strong><b>'+esc(item.wins)+'-'+esc(item.losses)+'</b></div>'}).join("")+'</section>';
 }).join("")+'</div>';
}
function leagueLeaderScene(){
 const categories=(leagueLeaders.categories||[]).filter(category=>["pointsPerGame","reboundsPerGame","assistsPerGame"].includes(category.name));
 if(!categories.length)return notAvailable("League leader data is not available.");
 return '<div class="pregame-leader-grid">'+categories.map(category=>{
  const top=(category.leaders||[]).slice(0,5);
  return '<section><header>'+esc(category.displayName||category.name)+'</header>'+top.map((leader,index)=>'<div><span>'+esc(index+1)+'</span><strong>'+esc(leader.athlete?.displayName||leader.athlete?.shortName||"Player")+'</strong><b>'+esc(leader.displayValue||leader.value||"—")+'</b></div>').join("")+'</section>';
 }).join("")+'</div>';
}
function upcomingGameCard(event){
 const c=competition(event),[away,home]=ordered(c);
 if(!away?.team||!home?.team)return "";
 const row=competitor=>'<div class="pregame-schedule-team">'+logo(competitor.team)+'<strong>'+esc(teamCode(competitor.team.abbreviation))+'</strong><b>'+esc(record(competitor))+'</b></div>';
 return '<article class="pregame-tomorrow-game"><small>'+esc(etStartTime(c.date||event.date))+'</small>'+row(away)+row(home)+'</article>';
}
function aroundLeagueScenes(makeScene){
 if(!aroundLeagueLoaded)return [];
 const scenes=[],recentFailures=aroundLeagueDays.filter(day=>aroundLeagueFailures.includes(day)),tomorrowFailed=aroundLeagueFailures.includes(tomorrowDate),pageSize=6;
 scenes.push(makeScene("conference","NBA STANDINGS","Eastern & Western Conferences",conferenceStandings(summary||{})));
 scenes.push(makeScene("leaders","NBA LEADERS","Top 5 season leaders",leagueLeaderScene()));
 scenes.push(makeScene("moments","LAST 3 DAYS","Five notable finals",notableFinals()));
 if(recentResults.length){
  const pages=Math.ceil(recentResults.length/pageSize);
  for(let page=0;page<pages;page++){
   const games=recentResults.slice(page*pageSize,(page+1)*pageSize).map(weeklyResultCard).filter(Boolean);
   const warning=recentFailures.length?'<p class="pregame-week-warning">Some results could not be loaded for '+esc(recentFailures.map(gameDateLabel).join(", "))+'.</p>':"";
   scenes.push(makeScene("week","LAST 3 DAYS","NBA final scores · "+(page+1)+" / "+pages,'<div class="pregame-week-grid">'+games.join("")+'</div>'+warning));
  }
 }else{
  const message=recentFailures.length?"Could not load results for "+recentFailures.map(gameDateLabel).join(", ")+".":"No completed NBA games were found in the previous 3 days.";
  scenes.push(makeScene("week","LAST 3 DAYS","Recent NBA results",notAvailable(message)));
 }
 if(tomorrowGames.length){
  const pages=Math.ceil(tomorrowGames.length/pageSize);
  for(let page=0;page<pages;page++){
   const games=tomorrowGames.slice(page*pageSize,(page+1)*pageSize).map(upcomingGameCard).filter(Boolean);
   scenes.push(makeScene("tomorrow","NBA TOMORROW","Upcoming games · "+(page+1)+" / "+pages,'<div class="pregame-tomorrow-grid">'+games.join("")+'</div>'));
  }
 }else{
  scenes.push(makeScene("tomorrow","NBA TOMORROW","Upcoming games",notAvailable(tomorrowFailed?"Tomorrow's schedule could not be loaded. Retrying shortly.":"No NBA games are scheduled for tomorrow.")));
 }
 return scenes;
}
async function loadAroundLeague(){
 if(aroundLeagueBusy||stopped)return;
 aroundLeagueBusy=true;
 const scheduled=competition(summary)?.date,anchor=/^\d{4}-\d{2}-\d{2}$/.test(scheduled||"")?scheduled:scheduled?dayET(scheduled):date;
 aroundLeagueDays=[3,2,1].map(offset=>shiftDate(anchor,-offset));
 tomorrowDate=shiftDate(anchor,1);
 const seasonYear=Number(anchor.slice(0,4))||new Date().getUTCFullYear();
 try{
  const leaderData=await fetchJson("https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/seasons/"+seasonYear+"/types/2/leaders?limit=50",12000);
  if(Array.isArray(leaderData.categories)){
   const categories=leaderData.categories.filter(category=>["pointsPerGame","reboundsPerGame","assistsPerGame"].includes(category.name));
   await Promise.all(categories.map(async category=>{
    await Promise.all((category.leaders||[]).slice(0,5).map(async leader=>{
     const ref=leader.athlete?.$ref;
     if(ref&&!leader.athlete?.displayName){
      try{leader.athlete=await fetchJson(ref.replace(/^http:/,"https:"),8000)}catch{}
     }
    }));
   }));
   leagueLeaders={categories};
  }
 }catch{leagueLeaders=[]}
 const days=[...aroundLeagueDays,tomorrowDate],results=await Promise.allSettled(days.map(loadBoard)),eventsFor=result=>result.status==="fulfilled"?(result.value.events||[]):[];
 aroundLeagueFailures=results.flatMap((result,index)=>result.status==="rejected"?[days[index]]:[]);
 const finals=results.slice(0,3).flatMap(eventsFor).filter(event=>{const c=competition(event),[away,home]=ordered(c);return state(c)==="post"&&Number.isFinite(Number(away?.score))&&Number.isFinite(Number(home?.score))});
 recentResults=[...new Map(finals.map(event=>[String(event.id),event])).values()].sort((a,b)=>Date.parse(competition(b)?.date||b.date)-Date.parse(competition(a)?.date||a.date));
 tomorrowGames=eventsFor(results[3]).filter(event=>state(competition(event))==="pre"&&ordered(competition(event)).every(competitor=>competitor?.team)).sort((a,b)=>Date.parse(competition(a)?.date||a.date)-Date.parse(competition(b)?.date||b.date));
 aroundLeagueLoaded=true;
 aroundLeagueBusy=false;
 if(summary&&state(competition(summary))==="pre")refreshPregame(false);
 if(aroundLeagueFailures.length&&!stopped)aroundLeagueTimer=setTimeout(loadAroundLeague,60000);
}
function startAroundLeague(){if(aroundLeagueStarted)return;aroundLeagueStarted=true;void loadAroundLeague()}
function preScenes(d,a,b,cycle){let series=(d.seasonseries||[])[0];let stA=statValue(d,a,"streak"),stB=statValue(d,b,"streak"),ltA=statValue(d,a,"Last Ten Games"),ltB=statValue(d,b,"Last Ten Games");
 const form='<div class="formStats">'+[[a,stA,ltA],[b,stB,ltB]].map(([id,s,l])=>'<div><small>'+esc(teamCode(compTeam(d,id).abbreviation))+' · STREAK</small><b>'+esc(s)+'</b><small>LAST 10 · '+esc(l)+'</small></div>').join("")+'</div>';
 const makeScene=(type,eyebrow,title,body,key=type+"-"+title)=>'<article class="pregame-scene pregame-'+type+' scene-layout-'+sceneVariant(template,cycle,"pregame",key)+'"><div class="pregame-scene-heading"><small>'+esc(eyebrow)+'</small><h2>'+esc(title)+'</h2><i></i></div><div class="pregame-scene-content">'+body+'</div></article>';
 return [
  makeScene("standings","SEASON CONTEXT","Standings & form",splitStats(d,a,b)+form),
  makeScene("results","RECENT RESULTS","Last five games",recent(d,a,b)),
  ...playerMatchupScenes(d,a,b,makeScene),
  makeScene("edges","TEAM STRENGTHS & GAPS","Season-stat edges",teamEdges(d,a,b)),
  makeScene("stats","SCORING","Points for & against",metricList(d,a,b,preMetrics.slice(0,2))),
  makeScene("stats","SHOOTING","Field-goal efficiency",metricList(d,a,b,preMetrics.slice(2,4))),
  makeScene("stats","COURT CONTROL","Rebounds & assists",metricList(d,a,b,preMetrics.slice(4,6))),
  makeScene("stats","DEFENSE & POSSESSION","Stops, steals & turnovers",metricList(d,a,b,preMetrics.slice(6))),
  makeScene("insight","MATCHUP NOTES","Where the teams differ",matchupRead(d,a,b,true)),
  makeScene("availability","GAME-DAY UPDATE","Player availability",injuryList(d,a,b)),
  makeScene("series","HEAD-TO-HEAD","Season series",'<div class="seriesbox"><b>'+esc(series?.summary||series?.shortSummary||"No series data")+'</b><p>'+esc(series?.description||"Regular-season matchup")+'</p></div>'),
  makeScene("schedule","AROUND THE LEAGUE","Today's other games",scheduleScene()),
  ...aroundLeagueScenes(makeScene)
 ];
}
function preView(d,a,b){
 const halftime=isHalftime(competition(d)),phase=halftime?"halftime":"pregame",build=cycle=>halftime?halftimeScenes(d,a,b,cycle):preScenes(d,a,b,cycle),baseline=build(0),cycle=Math.floor(preSegmentIndex/Math.max(1,baseline.length)),items=cycle?build(cycle):baseline,deckCycle=Math.floor(preSegmentIndex/items.length),scenes=shuffledSceneDeck(items,template,deckCycle,phase),index=preSegmentIndex%scenes.length;
 return {scene:scenes[index],progress:scenes.map((_,i)=>'<span class="'+(i===index?"active":"")+'"></span>').join("")};
}
function preBody(d,a,b){
 const view=preView(d,a,b);
 return '<div class="pregame-show variant'+variant+'"><div class="pregame-current pre-enter">'+view.scene+'</div><div class="pregame-progress">'+view.progress+'</div></div>';
}
function refreshPregame(animate=true){
 if(!summary||!showPregameInfo(competition(summary)))return;
 const current=$.querySelector(".pregame-current"),progress=$.querySelector(".pregame-progress");
 if(!current||!progress)return;
 const [away,home]=ordered(competition(summary));
 if(!away?.team?.id||!home?.team?.id)return;
 const view=preView(summary,away.team.id,home.team.id);
 if(animate){current.classList.remove("pre-enter");void current.offsetWidth}
 current.innerHTML=view.scene;
 if(animate)current.classList.add("pre-enter");
 progress.innerHTML=view.progress;
}
function updatePreCountdown(){
 if(sample||!summary)return;
 const c=competition(summary),clock=$.querySelector(".preTip");
 if(clock&&state(c)==="pre")clock.textContent=pregameCountdown(c.date);
}
function shotCoordinates(p){let x=p.coordinate?.x,y=p.coordinate?.y;if(typeof x!=="number"||typeof y!=="number"||x<0||x>50||y<0||y>47)return null;return {x,y}}
function courtSvg(p,a,b){let co=shotCoordinates(p);if(!co)return "";let side=String(p.team?.id)===String(a)?0:1;
 let x=side===0?12+co.y*5.6:588-co.y*5.6,y=12+co.x*3.12;
 return '<svg class="shot" viewBox="0 0 600 180" aria-label="Schematic shot location"><defs><pattern id="grain" width="24" height="180" patternUnits="userSpaceOnUse"><rect width="24" height="180" fill="#e4c795"/><rect width="10" height="180" fill="#d7b783" opacity=".45"/><path d="M12 0V180" stroke="#c1a374" opacity=".5"/></pattern></defs><rect width="600" height="180" rx="5" fill="url(#grain)"/><g fill="none" stroke="#fff7df" stroke-width="2"><rect x="8" y="8" width="584" height="164"/><path d="M300 8V172M8 61H116V119H8M592 61H484V119H592"/><circle cx="300" cy="90" r="30"/><circle cx="116" cy="90" r="30"/><circle cx="484" cy="90" r="30"/><path d="M8 20H57A86 86 0 0 1 57 160H8M592 20H543A86 86 0 0 0 543 160H592"/></g><circle cx="39" cy="90" r="6" fill="none" stroke="#b54628" stroke-width="3"/><circle cx="561" cy="90" r="6" fill="none" stroke="#b54628" stroke-width="3"/><image href="'+esc(safeLogo(compTeam(summary,b)))+'" x="268" y="58" width="64" height="64" opacity=".65"/><circle cx="'+x+'" cy="'+y+'" r="14" fill="white" opacity=".8"/><circle cx="'+x+'" cy="'+y+'" r="8" fill="'+(side===0?"var(--a)":"var(--b)")+'" stroke="white" stroke-width="2"/></svg><div class="shotCap">Shot location · schematic from provider coordinates</div>';
}
function playsPanel(d,a,b,players){let plays=(d.plays||[]).slice().sort((p,q)=>Number(q.sequenceNumber||0)-Number(p.sequenceNumber||0));if(!plays.length)return notAvailable("Waiting for the first play.");
 let shot=showCourt?plays.slice(0,10).find(p=>p.shootingPlay&&shotCoordinates(p)):null;
 let list=plays.slice(0,14),latest=list[0]?.id;
 const ids=new Map(players.map(x=>[String(x.athlete?.id),x.athlete]));
 let html=list.map((p,i)=>{let id=String(p.team?.id),team=compTeam(d,id),featured=shot&&p.id===shot.id,title=p.scoringPlay?"+"+(p.scoreValue||0)+(Number(p.scoreValue)===1?" Point":" Points"):p.shortDescription||p.type?.text||"Game action",ath=ids.get(String(p.participants?.[0]?.athlete?.id)),colorv=id===String(a)?"var(--a)":"var(--b)",assister=p.scoringPlay&&/\bassists?\b/i.test(p.text||"")?ids.get(String(p.participants?.[1]?.athlete?.id)):null;
  return '<article class="play '+(featured?"feature":"")+(i===0&&lastPlay!==null&&lastPlay!==latest?" motion":"")+'" style="--eventColor:'+colorv+'"><div class="action-icon">'+(team?.id?logo(team):'•')+'</div><div><div class="playhead"><div class="playtype">'+esc(title)+'</div><div class="playtime">'+esc(p.clock?.displayValue||"—")+' · '+esc(p.period?.displayValue||"")+'</div></div><p>'+esc(String(p.text||"").replace(/\s+/g," ").trim())+'</p>'+(featured?((ath||assister)?'<div class="actionpeople">'+(ath?'<div class="eventplayer">'+photo(ath)+'<div><small>'+(p.scoringPlay?"SCORER":"SHOT ATTEMPT")+'</small><strong>'+esc(ath.displayName||ath.shortName)+'</strong></div></div>':"")+(assister?'<div class="eventplayer">'+photo(assister)+'<div><small>ASSIST</small><strong>'+esc(assister.displayName||assister.shortName)+'</strong></div></div>':"")+'</div>':"")+courtSvg(p,a,b):i===0&&ath?'<div class="eventplayer topActor">'+photo(ath)+'<div><small>PLAYER</small><strong>'+esc(ath.displayName||ath.shortName)+'</strong></div></div>':"")+'</div><div class="playScore">'+(p.scoringPlay?esc(p.awayScore)+"–"+esc(p.homeScore):"")+'</div></article>'}).join("");
 lastPlay=latest;return '<div class="plays">'+html+'</div>'}
function playerTable(d,id,rows){
 const team=compTeam(d,id),all=rows.slice();
 if(density==="starters")rows=rows.filter(r=>r.starter).concat(rows.filter(r=>!r.starter&&!r.didNotPlay).sort((a,b)=>Number(b.values.PTS||0)-Number(a.values.PTS||0)).slice(0,3));
 // Active players and starters first, then bench players. DNP entries appear on later roster pages.
 rows=rows.slice().sort((a,b)=>Number(!!b.active)-Number(!!a.active)||Number(!b.didNotPlay)-Number(!a.didNotPlay)||Number(!!b.starter)-Number(!!a.starter)||Number(b.values.MIN||0)-Number(a.values.MIN||0));
 const compact=density==="compact",size=compact?Math.max(1,rows.length):portrait?6:Math.max(5,Math.min(8,Math.floor((virtualH-420)/98))),pages=Math.max(1,Math.ceil(rows.length/size)),page=pageIndex%pages,from=Math.min(Math.max(0,rows.length-size),page*size),shown=rows.slice(from,from+size);
 const cols=["MIN","PTS","FG","3PT","FT","REB","AST","STL","BLK","TO","PF","+/-"];
 let body=shown.map(row=>{let a=row.athlete,highlight=row.active?"highlight":"";return '<tr class="'+highlight+'"><td>'+photo(a)+'<span class="pname" title="'+esc(a.displayName)+'">'+esc(a.shortName||a.displayName)+'</span></td>'+cols.map(k=>'<td'+(k==="PTS"?' class="statpts"':'')+'>'+esc(row.didNotPlay?"—":row.values[k]??"—")+'</td>').join("")+'</tr>'}).join("");
 return '<div class="boxgroup" style="--rowHeight:'+(compact?22:46)+'px;--rowFont:'+(compact?14:17)+'px"><div class="teamtitle">'+logo(team,"")+' '+esc(team.displayName||team.abbreviation)+'<span class="rightnote">'+(density==="starters"?"FEATURED":all.length+" PLAYERS")+(pages>1?" · "+(page+1)+"/"+pages:"")+'</span></div><div class="tablewrap">'+(shown.length?'<table class="playerTable '+(compact?"compacttable":"")+'"><thead><tr><th>PLAYER</th>'+cols.map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+body+'</tbody></table>':notAvailable("No player box score yet."))+'</div></div>'
}
function liveBody(d,a,b){let ra=listRows(d,a),rb=listRows(d,b);let cl=density==="compact"?" compact":"";
 const cards=[
  panel("Latest plays","NEWEST FIRST",playsPanel(d,a,b,[...ra,...rb]),"fill"),
  panel("Player box scores",density==="compact"?"FULL ROSTER":"AUTO-ROTATING ROSTER",playerTable(d,a,ra)+playerTable(d,b,rb),"fill"),
  panel("Team comparison","GAME",metricList(d,a,b,liveMetrics),"fill")
 ];
 return '<div class="bodygrid live-grid variant'+variant+cl+'"><div class="column">'+cards[0]+'</div><div class="column">'+cards[1]+'</div><div class="column">'+cards[2]+'</div></div>'
}
function applyTheme(a,b){let ca=color(a,"#315c92"),cb=color(b,"#087e54"),theme=q.get("theme")||"auto";let dist=Math.sqrt([1,3,5].reduce((s,i)=>s+(parseInt(ca.slice(i,i+2),16)-parseInt(cb.slice(i,i+2),16))**2,0));if(dist<100&&/^[0-9a-fA-F]{6}$/.test(b?.alternateColor||""))cb="#"+b.alternateColor;$.style.setProperty("--a",ca);$.style.setProperty("--b",cb);$.style.setProperty("--ap",pale(ca,theme==="white"?.055:.15));$.style.setProperty("--bp",pale(cb,theme==="white"?.055:.15));$.style.setProperty("--bg",theme==="ice"?"#e5f0f8":theme==="warm"?"#f1ede5":theme==="white"?"#f1f3f6":pale(ca,.045))}
function fitContent(){
 if(!portrait)for(const wrap of $.querySelectorAll(".tablewrap")){const group=wrap.closest(".boxgroup"),rows=wrap.querySelectorAll("tbody tr"),head=wrap.querySelector("thead");if(!rows.length||!head)continue;let compact=density==="compact",rh=Math.max(compact?15:29,Math.min(compact?32:55,Math.floor((wrap.clientHeight-head.offsetHeight-3)/rows.length)));group.style.setProperty("--rowHeight",rh+"px");group.style.setProperty("--rowFont",compact?(rh<21?"12px":"14px"):(rh<38?"15px":"17px"))}
 if(!portrait)for(const list of $.querySelectorAll(".metriclist")){const n=list.querySelectorAll(".metricrow").length;if(!n)continue;let mh=Math.max(21,Math.min(62,Math.floor((list.clientHeight-12)/n)));list.style.setProperty("--mh",mh+"px");list.style.setProperty("--mf",mh<29?"16px":mh<35?"18px":"20px");list.style.setProperty("--ml",mh<29?"12px":mh<35?"14px":"16px")}
 const feed=$.querySelector(".plays");if(feed&&!portrait){for(const item of feed.querySelectorAll(".play")){if(item.getBoundingClientRect().bottom>feed.getBoundingClientRect().bottom+1)item.style.visibility="hidden";}}
}
function etStamp(ms){return ms?new Date(ms).toLocaleTimeString("en-US",{timeZone:"America/New_York",hour:"2-digit",minute:"2-digit",second:"2-digit"})+" ET":"—"}
function updateFooter(){const f=$.querySelector("#feed-status");if(f&&!sample)f.textContent=(failed?"STALE · last received ":"Data checked ")+etStamp(updated)+(changedAt&&!failed?" · changed "+etStamp(changedAt):"");}
function render(){
 if(!summary)return;
 const c=competition(summary),[away,home]=ordered(c);if(!away?.team||!home?.team){$.innerHTML='<div class="emptyState"><strong>FLAGGED OUT</strong><p>Match information is not available.</p></div>';return}
 const a=away.team.id,b=home.team.id,st=state(c),showInfo=showPregameInfo(c);applyTheme(away.team,home.team);const source=sample?"RECORDED SAMPLE · NOT LIVE":failed?"FEED CONNECTION LOST · LAST KNOWN DATA":st==="in"?"● LIVE GAME DATA":st==="post"?"GAME COMPLETE":"PREGAME COVERAGE";
 document.title="Flagged Out | "+teamCode(away.team.abbreviation)+" vs "+teamCode(home.team.abbreviation);
 let timestamp=etStamp(updated);
 $.innerHTML='<div class="barhead"><div class="mark">FLAGGED <span>OUT</span> <span style="color:#64768a;font-size:16px;letter-spacing:.3px;margin-left:8px">NBA GAME CENTER</span></div><div class="liveTag" style="'+(sample||failed?"color:#985b16":"")+'">'+esc(source)+'</div><span class="sourceLabel">'+esc(c.status?.type?.state==="pre"?"NBA REGULAR SEASON":c.status?.type?.description||"NBA GAME")+'</span></div>'+scorebar(c,summary)+otherGames()+(showInfo?preBody(summary,a,b):liveBody(summary,a,b))+'<div class="footer"><span>FLAGGED OUT · INDEPENDENT NBA COVERAGE</span><span>Data, logos & headshots: ESPN / respective rights holders</span><span id="feed-status" class="'+(failed?"stale":"")+'">'+(sample?"Recorded sample · Dec 14, 2026 ET":failed?"STALE · last received "+esc(timestamp):"Last received "+esc(timestamp))+'</span></div>';
 fitContent(); updateFooter();
}
function signature(d){let c=competition(d);return JSON.stringify([c?.status,c?.competitors?.map(x=>[x.score,x.linescores,x.record]),d.boxscore,d.leaders,d.injuries,d.lastFiveGames,(d.plays||[]).slice(-18)]);}
function refreshTicker(){let current=$.querySelector(".ticker"),markup=otherGames();if(current&&markup){let wrapper=document.createElement("div");wrapper.innerHTML=markup;current.replaceWith(wrapper.firstElementChild)}else if(!current&&markup&&summary)render();}
function refreshRoster(){if(!summary||state(competition(summary))==="pre"||density==="compact")return;const [a,b]=ordered(competition(summary));const groups=$.querySelectorAll(".boxgroup");if(groups.length!==2)return;for(const [i,team] of [a,b].entries()){let w=document.createElement("div");w.innerHTML=playerTable(summary,team.team.id,listRows(summary,team.team.id));groups[i].replaceWith(w.firstElementChild)}fitContent();}
async function boardPoll(){if(stopped)return;try{const d=await loadBoard(date),key=JSON.stringify((d.events||[]).map(e=>[e.id,competition(e)?.status,competition(e)?.competitors?.map(x=>[x.score,x.records])]));board=d;if(key!==boardSig&&summary){boardSig=key;refreshTicker();}}catch{}finally{if(!stopped)timerBoard=setTimeout(boardPoll,12000)}}
async function summaryPoll(){if(stopped||busy)return;busy=true;let started=Date.now();try{
 let data=await loadSummary(game);if(!competition(data))throw Error("Game data unavailable");
 let sig=signature(data),recovered=failed;matchAudio.observe(data,{recovered});
 summary=data;updated=Date.now();failed=false;failures=0;
 if(showPregameInfo(competition(data)))startAroundLeague();
 if(sig!==lastSig||recovered){lastSig=sig;changedAt=updated;if(showPregameInfo(competition(data))){refreshPregame(false);updatePreCountdown();updateFooter()}else render()}
 else updateFooter();
}catch(err){let wasFailed=failed;failed=true;failures++;if(summary){if(!wasFailed){if(showPregameInfo(competition(summary)))refreshPregame(false);else render()}else updateFooter()}else $.innerHTML='<div class="emptyState"><strong>FLAGGED OUT</strong><p>Could not receive game data. Retrying automatically…</p></div>'}finally{busy=false;if(!stopped){let delay=failures?Math.min(60000,Math.max(10000,refresh*1000*2**Math.min(4,failures))):Math.max(1000,refresh*1000-(Date.now()-started));timerGame=setTimeout(summaryPoll,delay)}}}
function startPaging(){timerPage=setInterval(()=>{let now=Date.now();updatePreCountdown();if(now-lastPageCycle>=14000){lastPageCycle=now;pageIndex++;refreshRoster()}if(now-lastTickerCycle>=12000){lastTickerCycle=now;tickerIndex++;refreshTicker();if(summary&&showPregameInfo(competition(summary))&&now-lastPreCycle>=12000){lastPreCycle=now;preSegmentIndex++;refreshPregame()}}},1000)}
async function init(){if(sample){try{const summaryName=sample==="pre"?"pre":"live";[summary,board]=await Promise.all([fetchJson("samples/"+summaryName+".json"),fetchJson("samples/scoreboard.json")]);if(sample==="halftime"){const c=competition(summary);if(c?.status)c.status={...c.status,displayClock:"0:00",period:2,type:{...c.status.type,state:"in",description:"Halftime",detail:"Halftime",shortDetail:"Halftime"}}}render();startPaging();if(showPregameInfo(competition(summary)))startAroundLeague()}catch{$.innerHTML='<div class="emptyState"><strong>Sample unavailable</strong></div>'};return}
if(!/^\d{1,15}$/.test(game)){try{board=await loadBoard(date);let e=(board.events||[]).find(x=>state(competition(x))==="in")||board.events?.[0];if(e){let u=new URL(location.href);u.searchParams.set("game",e.id);u.searchParams.set("date",date);location.replace(u.href);return}}catch{}$.innerHTML='<div class="emptyState"><strong>FLAGGED OUT</strong><p>No game selected or no game received. Open the studio to select a matchup.</p></div>';return}
 startPaging();void summaryPoll();void boardPoll();
}
init();addEventListener("pagehide",()=>{stopped=true;matchAudio.stop();clearTimeout(timerBoard);clearTimeout(timerGame);clearTimeout(aroundLeagueTimer);clearInterval(timerPage)});
