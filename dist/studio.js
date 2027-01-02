import {recordFootballViews,readFootballHistory} from "./football-smart.js?v=3.28";
import {displayText} from "./display-text.js?v=3.12";
import {PRESET_COUNT,presetLabel,normalizePresentation} from './pregame-presentation.js?v=3.6';
import {loadBoard,competition,state,ordered,teamCode,safeLogo,esc as htmlEscape} from "./data.js";
import {normalizeFieldDelay} from "./broadcast-engine.js?v=3.2";
import {setupYoutube} from "./youtube.js?v=3.27";
import {leagueKey,leagueInfo,isBasketball,leagueCode,leagueLogo,loadLeagueBoard,scheduleDates,scheduleEvents,rankLeague,casablancaTime} from "./leagues.js?v=3.28";
import {windowDates,windowEvents,eventDate,eventWindow,windowStatus} from "./window.js";
import {createAudioPlayer} from "./audio.js";
import {scheduledStart,countdownText,sortPriorities} from "./priority.js";
import {DashboardClock,setMoroccoOffset,getMoroccoOffset,offsetLabel} from "./dashboard-clock.js?v=3.24";
const esc=value=>htmlEscape(displayText(value));
const $=id=>document.getElementById(id),game=$("game"),preview=$("preview"),settingKeys=["theme","interval","density","mv","sv","ticker-mode","ticker-speed","shotTraceMode","camera","preStyle","footballVoiceVolume","footballCrowdVolume"];
for(let i=0;i<PRESET_COUNT;i++)$("preStyle").add(new Option(presetLabel(i),String(i)));
let events=[],rankings=[],epoch=0,loadingBoard=false,league=leagueKey(new URLSearchParams(location.search).get("league")),mode="active",lastFetch=0,sortBy="soonest";
const selections=new Map();const selectionKey=()=>league+":"+mode;
const boardCache=new Map();
const dashboardClock=new DashboardClock(), dashboardNow=()=>dashboardClock.now();
window.flaggedOutSynchronizedNow=()=>dashboardClock.synced?dashboardNow():null;
try{setMoroccoOffset(localStorage.getItem("fo2-morocco-clock-v26")||"auto")}catch{}
const clockUrl=()=>new URL("index.html",location.href).href;
let updatedAt=null,updatedPartial=false;
function clockSuspect(){return !dashboardClock.synced&&events.some(e=>state(competition(e))==="in"&&(scheduledStart(e)??-Infinity)>dashboardNow()+120000)}
function dashboardCountdown(start){return clockSuspect()?"Clock check needed":countdownText(start,dashboardNow())}
function renderClock(){const el=$("morocco-now");if(el)el.textContent=casablancaTime(dashboardNow())+" "+offsetLabel(dashboardNow());const cs=$("clock-source"),drift=Math.round(Math.abs(dashboardClock.drift)/60000);cs.textContent=dashboardClock.synced?(dashboardClock.source==="server"?"Server clock synced":"Site clock synced")+(drift>=1?" · device differed by "+drift+"m":""):(clockSuspect()?"Clock mismatch · check device":"Device clock · not verified");cs.classList.toggle("clock-warning",!dashboardClock.synced);if(updatedAt!=null)$("priority-updated").textContent=(updatedPartial?"Partial feed · ":"Updated ")+casablancaTime(updatedAt)+" "+offsetLabel(updatedAt)}
async function syncDashboardClock(force=false){const before=dashboardNow(),wasSynced=dashboardClock.synced;await dashboardClock.sync(clockUrl(),force,new URL("api/time",location.href).href);const correction=dashboardNow()-before;if(!wasSynced&&dashboardClock.synced&&updatedAt!=null&&Math.abs(correction)>30000)updatedAt+=correction;updateCountdowns()}

try{if(localStorage.getItem("fo2-priority-sort")==="score")sortBy="score"}catch{}
const youtube=setupYoutube(()=>events.find(e=>String(e.id)===game.value),config,()=>league);
try{let saved=JSON.parse(localStorage.getItem("flagged-out-broadcast-v2")||"{}");for(let k of settingKeys)if(saved[k]!==undefined)$(k).value=saved[k];for(let k of ["ticker","music","sfx","recap","shotTrace","shotZoom","footballDynamic","footballPlayers","footballVoice","footballCrowd","footballChat"])if(typeof saved[k]==="boolean")$(k).checked=saved[k]}catch{}
$("preStyle").value=normalizePresentation($("preStyle").value);
const readDelay=()=>{const fallback=isBasketball(league)?0:10;try{return normalizeFieldDelay(localStorage.getItem("fo2-field-delay-"+league),fallback)}catch{return fallback}};
function setDelayControls(){const delay=String(readDelay()),select=$("field-delay");const preset=[...select.options].some(o=>o.value===delay);select.value=preset?delay:"custom";$("custom-delay").value=preset?(delay==="0"?"50":delay):delay;$("custom-delay-wrap").hidden=preset}
function selectedDelay(){return normalizeFieldDelay($("field-delay").value==="custom"?$("custom-delay").value:$("field-delay").value,readDelay())}
function saveDelay(){const delay=selectedDelay();$("custom-delay").value=String(delay);try{localStorage.setItem("fo2-field-delay-"+league,String(delay))}catch{}sync()}
function config(){return {footballDynamic:$("footballDynamic").checked,footballPlayers:$("footballPlayers").checked,footballVoice:$("footballVoice").checked,footballCrowd:$("footballCrowd").checked,footballChat:$("footballChat").checked,footballVoiceVolume:Number($("footballVoiceVolume").value),footballCrowdVolume:Number($("footballCrowdVolume").value),preStyle:normalizePresentation($("preStyle").value),camera:$("camera").value,recap:$("recap").checked,shotTrace:$("shotTrace").checked,shotZoom:$("shotZoom").checked,shotTraceMode:$("shotTraceMode").value,fieldDelay:selectedDelay(),tickerMode:$("ticker-mode").value,tickerSpeed:$("ticker-speed").value,theme:$("theme").value,interval:$("interval").value,density:$("density").value,ticker:$("ticker").checked,music:$("music").checked,mv:Number($("mv").value),sfx:$("sfx").checked,sv:Number($("sv").value)}}
const audition=createAudioPlayer({settings:config(),preview:true,onError:()=>{$("audio-feedback").textContent="Audio preview unavailable. Try again."}});
function updateAudioControls(){
 const c=config();audition.update(c);$("mv-value").textContent=c.mv+"%";$("sv-value").textContent=c.sv+"%";
 $("music-preview").disabled=!c.music||c.mv===0;$("sfx-preview").disabled=!c.sfx||c.sv===0;
 $("music-preview").textContent=audition.playing?"Stop music":"Preview music";
}
function stopAudition(){audition.stopMusic();updateAudioControls()}
$("music-preview").onclick=async()=>{if(audition.playing){stopAudition();$("audio-feedback").textContent="Music preview stopped."}else{const ok=await audition.startMusic();updateAudioControls();$("audio-feedback").textContent=ok?"Playing background music at selected volume.":"Audio preview could not start."}};
$("sfx-preview").onclick=async()=>{const ok=await audition.testCue();$("audio-feedback").textContent=ok?"Gentle three-point notification.":"Audio preview could not start."};
function url(sample,previewMode=false){let u=new URL("broadcast.html",location.href);u.searchParams.set("league",league);let c=config();u.searchParams.set("v","339");u.searchParams.set("motion","full");for(let k in c){if(k.startsWith("football")&&isBasketball(league))continue;if((k==="shotTrace"||k==="shotTraceMode"||k==="shotZoom")&&!isBasketball(league))continue;if(previewMode&&["music","mv","sfx","sv","footballVoice","footballCrowd"].includes(k))continue;u.searchParams.set(k,typeof c[k]==="boolean"?(c[k]?"1":"0"):c[k])}if(previewMode)u.searchParams.set("preview","1");if(sample)u.searchParams.set("sample",sample);else {u.searchParams.set("game",game.value);u.searchParams.set("date",eventDate(events.find(e=>String(e.id)===game.value)))}return u.href}
function sync(){$("footballPlayers").disabled=!$("footballDynamic").checked;$("footballChat").disabled=!$("footballDynamic").checked;$("shotTraceMode").disabled=!$("shotTrace").checked;highlightRanking();try{localStorage.setItem("flagged-out-broadcast-v2",JSON.stringify({...config(),"ticker-mode":$("ticker-mode").value,"ticker-speed":$("ticker-speed").value}))}catch{}updateAudioControls();if(game.value&&events.some(e=>String(e.id)===game.value)){let next=url(undefined,true);if(preview.src!==next)preview.src=next;$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=false;selections.set(selectionKey(),game.value);youtube.selectionChanged(league+":"+game.value);$("previewstatus").textContent=mode==="results"?"Final game report":"Match feed · active"}else{$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true;preview.src=url("pre",true);$("previewstatus").textContent="No active matchup";youtube.selectionChanged("")}}
updateAudioControls();
function logoFor(team){const u=leagueLogo(team,league);return u?'<img src="'+htmlEscape(u)+'" alt="" loading="lazy">':""}
function rankLabel(item){return item.score===null?item.tier:item.score+"% · "+item.tier}
function rankTitle(item){const c=item.components;if(!c)return item.reason;if(!isBasketball(league)&&c.importance!==undefined)return "Priority "+item.score+"/100 · team interest "+c.appeal+" · balance "+c.balance+" · importance "+c.importance+" · competing games "+c.overlap+(c.personal!=null?" · channel history "+c.historyCount+" games":" · no usable channel history");return "Estimated score "+item.score+"/100. Editorial team appeal "+c.appeal+"/100, records "+c.quality+"/100, matchup balance "+c.balance+"/100, tip-off time "+c.time+"/100."+(c.rivalry?" Rivalry bonus.":"")+(c.recordsKnown?"":" Missing records use a neutral estimate.")}
function highlightRanking(){for(const el of $("priority-list").querySelectorAll("button[data-game]")){let chosen=el.dataset.game===game.value;el.classList.toggle("active",chosen);el.setAttribute("aria-pressed",String(chosen))}}
function renderRanking(){
 const root=$("priority-list");
 if(!rankings.length){root.innerHTML='<p class="muted">'+esc(emptyMessage())+'</p>';return}
 root.innerHTML=rankings.map(item=>{
  const e=item.event,c=competition(e),[a,b]=ordered(c);const score=item.score;
  const value=score===null?"—":score+"%";
  const level=item.level||"closed",pre=state(c)==="pre",start=scheduledStart(e);
  const countdown=pre?'<div class="priority-timing"><span class="priority-local-time">'+esc(item.localTime)+'</span><span class="priority-countdown" role="timer" aria-live="off" data-countdown="'+(start??"")+'">'+esc(dashboardCountdown(start))+'</span></div>':"";
  const context=pre?'<div class="priority-context"><span>Scheduled</span><span>'+esc(item.reason)+'</span></div>':'<div class="priority-context"><span>'+esc(item.status)+'</span><span>'+esc(item.reason)+'</span></div>';
  return '<button type="button" class="priority-item '+level+'" data-game="'+htmlEscape(String(e.id))+'" aria-pressed="false" title="'+esc(rankTitle(item))+'"><div class="priority-match">'+logoFor(a.team)+'<strong>'+esc(leagueCode(a.team,league))+'</strong><span class="match-vs">vs</span>'+logoFor(b.team)+'<strong>'+esc(leagueCode(b.team,league))+'</strong></div><div class="priority-score"><strong>'+esc(value)+'</strong><span>'+esc(item.tier)+'</span></div>'+context+countdown+(!pre&&mode==="active"&&state(c)==="in"?'<div class="priority-schedule">'+esc(c.status?.type?.shortDetail||c.status?.type?.detail||"In progress")+'</div>':'')+'<div class="priority-meter"><i style="width:'+(score??0)+'%"></i></div></button>'
 }).join("");
 for(const el of root.querySelectorAll("button[data-game]"))el.onclick=()=>{game.value=el.dataset.game;sync();};
 highlightRanking();
}
function updateCountdowns(){
 renderClock();const now=dashboardNow();
 for(const el of $("priority-list").querySelectorAll("[data-countdown]")){
  const value=dashboardCountdown(el.dataset.countdown);
  if(el.textContent!==value)el.textContent=value;
 }
}
function rebuildGameOptions(chosen){
 game.textContent="";
 for(const item of rankings){
  const [a,b]=ordered(competition(item.event)),pre=state(competition(item.event))==="pre";
  const title=(league==="nba"?leagueCode(a.team,league):a.team.displayName||leagueCode(a.team,league))+" @ "+(league==="nba"?leagueCode(b.team,league):b.team.displayName||leagueCode(b.team,league))+" — "+(pre?item.localTime:item.status)+(item.score===null?"":" · "+item.score+"%");
  game.add(new Option(displayText(title),String(item.event.id)));
 }
 game.value=rankings.some(x=>String(x.event.id)===chosen)?chosen:String(rankings[0]?.event.id??"");
}
function setRankTimestamp(partial=false){updatedAt=dashboardNow();updatedPartial=partial;renderClock()}
function emptyMessage(){return mode==="active"?"No live games or games starting within 5 hours.":mode==="upcoming"?"No upcoming games in the next 7 days.":"No completed games within the past 7 days."}
function setWorkspace(){
 const label=leagueInfo(league).label,football=!isBasketball(league);
 $("nba-trace-setting").hidden=football;
 $("football-settings").hidden=!football;$("football-demo").hidden=!football;$("football-history").hidden=!football;$("history-views").disabled=mode!=="results";$("history-save").disabled=mode!=="results";$("history-note").textContent=football?(mode==="results"?"Select a completed match and enter its actual stream views.":"Choose Results to record the actual views of a past stream."):"";
 $("priority-method-text").textContent=football?"Smart Match Selection: team interest (39%), records (13%), competitive balance (19%), US Eastern kickoff (8%), game importance (14%), competing games starting within 90 minutes (7%), with rivalry and close-live bonuses. If you record actual channel views, a small history adjustment applies. Not measured YouTube search demand, a viewer forecast, or a guarantee.":"Editorial team-interest rating (58%), team win records (16%), matchup balance or current point gap (18%), and US Eastern start time (8%). Selected rivalries and close live games receive a small bonus. These percentages are a prioritization score, not a prediction of viewers, monetization, or measured popularity. Refreshes every 30 seconds.";
 
 $("shot-trace-label").textContent=label+" shot trajectory trail";$("shot-zoom-label").textContent=label+" shot camera zoom";$("shot-demo").textContent=label+" made shot demo";
 setDelayControls();$("delay-league").textContent=label;
 for(const b of document.querySelectorAll("[data-league]")){const active=b.dataset.league===league;b.classList.toggle("selected",active);b.setAttribute("aria-pressed",String(active))}
 $("priority-title").textContent=label+(mode==="results"?" results":" match priorities");$("priority-subtitle").textContent=(mode==="active"?"Live and starting within 5 hours · estimated live potential":mode==="upcoming"?"Next 7 days · estimated live potential":"Completed games · past 7 days")+" · Casablanca "+offsetLabel(dashboardNow());
 $("interval").querySelector('option[value="5"]').textContent=football?"Fast · 3s scoreboard / 5s stats":"Fast · 5 sec";
 $("broadcast-note").textContent=football?"Open a match in a browser or OBS. In Fast mode the scoreboard is checked about every 3 seconds and full stats every 5 seconds during play. The data provider can report events later. The field depicts only reported positions and last-play data; it is not player tracking. Team graphics and player photos are editorial references.":"Choose a match and open its own page in a browser or OBS. The match page has no studio controls. Fast mode checks every 5 seconds. The provider may cache updates or report them later; a recorded sample is visibly labeled. Team graphics and player images are editorial references from their respective rights holders.";
 $("ticker-label").textContent="Show cross-league scores and headlines";
 $("preview-pre-label").textContent=football?"Pre-game desk, standings, leaders and injury report when available.":"Season leaders, team statistics, injury report, last five, season series.";
 $("preview-live-label").textContent=football?"Persistent field, schematic play movement, synchronized event graphics, rotating match insights and reported player stats.":"Persistent illustrated court, on-court player stats, reported shots and recent plays.";
 $("sample-actions").hidden=false;$("shot-demo").hidden=!isBasketball(league);$("schedule-mode").value=mode;$("priority-sort-wrap").hidden=mode==="results";$("priority-sort").value=sortBy;
}
async function refresh({quiet=false,force=false}={}){
 if(loadingBoard&&!force)return;const e=++epoch,l=league,m=mode,chosen=game.value||selections.get(selectionKey());loadingBoard=true;lastFetch=Date.now();
 if(!quiet){updatedAt=null;game.innerHTML="<option value=''>Loading matches…</option>";$("loadmessage").textContent="Checking "+leagueInfo(l).label+" schedule…";$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true;$("priority-updated").textContent="Loading…";$("priority-list").innerHTML='<p class="muted">Fetching matchups…</p>';}
 const dates=scheduleDates(m,dashboardNow()),boards=[],failures=[];
 for(let i=0;i<dates.length;i+=4){const batch=dates.slice(i,i+4),results=await Promise.allSettled(batch.map(async d=>{const key=l+":"+d,old=boardCache.get(key);if(quiet&&m!=="active"&&old&&Date.now()-old.at<120000)return old.data;const v=await loadLeagueBoard(d,l);if(!Array.isArray(v?.events))throw Error("Missing events");boardCache.set(key,{data:v,at:Date.now()});return v}));if(epoch!==e)return;results.forEach((r,j)=>{if(r.status==="fulfilled")boards.push(r.value);else{failures.push(batch[j]);const prev=boardCache.get(l+":"+batch[j]);if(prev)boards.push(prev.data)}});}
 if(epoch!==e)return;loadingBoard=false;
 if(!boards.length){updatedAt=null;events=[];rankings=[];game.innerHTML="<option value=''>Schedule unavailable</option>";$("loadmessage").textContent="Feed unavailable. Try Refresh.";$("conn").textContent="Feed unavailable";$("priority-updated").textContent="Unavailable";$("priority-list").innerHTML='<p class="muted">Match data unavailable. Try Refresh.</p>';sync();return}
 const now=dashboardNow();events=scheduleEvents(boards,m,now);rankings=sortPriorities(rankLeague(events,l,m,now),m,sortBy);game.textContent="";
 if(!events.length){game.add(new Option("No available matchups",""));$("loadmessage").textContent=emptyMessage()+(failures.length?" (partial feed)":"")}
 else{
 rebuildGameOptions(chosen);
 const live=events.filter(x=>eventWindow(x,now)==="live").length;$("loadmessage").textContent=(m==="active"?live+" live · "+(events.length-live)+" upcoming within 5h":events.length+(m==="results"?" completed games":" upcoming games"))+(failures.length?" · partial feed":"");
 }
 $("conn").textContent=failures.length===dates.length?"Stale · last known":failures.length?"Partial feed":"Feed connected";renderRanking();setRankTimestamp(failures.length>0);sync();
}
function changeWorkspace(l,m){if(l===league&&m===mode)return;if(game.value)selections.set(selectionKey(),game.value);league=l;mode=m;setDelayControls();events=[];rankings=[];game.textContent="";sync();setWorkspace();const u=new URL(location.href);u.searchParams.set("league",league);history.replaceState(null,"",u);void refresh({force:true})}
for(const b of document.querySelectorAll("[data-league]"))b.onclick=()=>changeWorkspace(leagueKey(b.dataset.league),"active");
$("schedule-mode").onchange=()=>changeWorkspace(league,$("schedule-mode").value);
$("priority-sort").onchange=()=>{
 sortBy=$("priority-sort").value==="score"?"score":"soonest";
 try{localStorage.setItem("fo2-priority-sort",sortBy)}catch{}
 if(!rankings.length||(loadingBoard&&!game.value))return;
 const chosen=game.value;
 rankings=sortPriorities(rankings,mode,sortBy);
 rebuildGameOptions(chosen);renderRanking();
};
$("refresh").onclick=async()=>{await syncDashboardClock(true);return refresh({force:true})};game.onchange=sync;for(let k of [...settingKeys,"ticker","music","sfx","recap","shotTrace","shotZoom","footballDynamic","footballPlayers","footballVoice","footballCrowd","footballChat"])$(k).onchange=sync;for(let k of ["mv","sv","footballVoiceVolume","footballCrowdVolume"])$(k).oninput=sync; $("field-delay").onchange=()=>{const custom=$("field-delay").value==="custom";$("custom-delay-wrap").hidden=!custom;if(custom){$("custom-delay").focus();$("custom-delay").select()}saveDelay()};$("custom-delay").onchange=saveDelay;$("custom-delay").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();saveDelay();$("custom-delay").blur()}};
$("open").onclick=()=>{stopAudition();window.open(url(),"_blank","noopener")};$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(url());$("feedback").textContent="OBS URL copied."}catch{$("feedback").textContent=url()}};$("replay").onclick=()=>{stopAudition();window.open(url("live"),"_blank","noopener")};$("pregame").onclick=()=>{stopAudition();window.open(url("pre"),"_blank","noopener")};$("shot-demo").onclick=()=>{stopAudition();const u=new URL(url("shot",true));u.searchParams.set("league",league);u.searchParams.set("fieldDelay","0");u.searchParams.set("shotTrace","1");u.searchParams.set("shotTraceMode","made");u.searchParams.set("shotZoom","1");window.open(u.href,"_blank","noopener")};$("half-demo").onclick=()=>{stopAudition();window.open(url("half"),"_blank","noopener")};$("timeout-demo").onclick=()=>{stopAudition();window.open(url("timeout"),"_blank","noopener")};$("final-demo").onclick=()=>{stopAudition();window.open(url("final"),"_blank","noopener")};
$("football-demo").onclick=()=>{stopAudition();const u=new URL(url("feature",false));u.searchParams.set("fieldDelay","0");window.open(u.href,"_blank","noopener")};
$("history-save").onclick=()=>{const item=events.find(e=>String(e.id)===game.value),v=$("history-views").value.trim(),n=Number(v);if(mode!=="results"||!item||state(competition(item))!=="post"||!v||!Number.isInteger(n)||n<0){$("history-note").textContent="Select a completed game and enter a non-negative whole number.";return}const ok=recordFootballViews(league,item.id,ordered(competition(item)),n);$("history-note").textContent=ok?"Saved "+n.toLocaleString("en-US")+" actual views · "+readFootballHistory().filter(h=>h.league===league).length+" recorded matches.":"Could not save history.";if(ok)$("history-views").value=""};
$("morocco-offset").value=String(getMoroccoOffset());
$("morocco-offset").onchange=()=>{setMoroccoOffset($("morocco-offset").value);try{localStorage.setItem("fo2-morocco-clock-v26",String(getMoroccoOffset()))}catch{}setWorkspace();if(events.length){const chosen=game.value;rankings=sortPriorities(rankLeague(events,league,mode,dashboardNow()),mode,sortBy);rebuildGameOptions(chosen);renderRanking()}renderClock()};
setWorkspace();renderClock();syncDashboardClock(true).then(()=>refresh());

const countdownTimer=setInterval(updateCountdowns,1000);
const rankingTimer=setInterval(async()=>{await syncDashboardClock();if(mode==="active"||Date.now()-lastFetch>=120000)refresh({quiet:true})},30000);
addEventListener("visibilitychange",()=>{if(!document.hidden){updateCountdowns();syncDashboardClock().then(()=>refresh({quiet:true}))}});
addEventListener("pagehide",()=>{clearInterval(rankingTimer);clearInterval(countdownTimer);audition.stop()});

// Live Manager link carries only selected match identity, no credentials.
$("live-manager-link").addEventListener("click",()=>{const u=new URL("live-manager.html",location.href);u.searchParams.set("league",league);if(game.value)u.searchParams.set("game",game.value);$("live-manager-link").href=u.href});
