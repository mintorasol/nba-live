import {loadBoard,competition,state,ordered,teamCode,safeLogo,esc} from "./data.js";
import {setupYoutube} from "./youtube.js";
import {leagueKey,leagueInfo,leagueCode,leagueLogo,loadLeagueBoard,scheduleDates,scheduleEvents,rankLeague,casablancaTime} from "./leagues.js?v=29";
import {windowDates,windowEvents,eventDate,eventWindow,windowStatus} from "./window.js?v=29";
import {createAudioPlayer} from "./audio.js";
import {scheduledStart,countdownText,sortPriorities} from "./priority.js?v=29";
const $=id=>document.getElementById(id),game=$("game"),preview=$("preview"),settingKeys=["theme","interval","density","mv","sv"];
let events=[],rankings=[],epoch=0,loadingBoard=false,league=leagueKey(new URLSearchParams(location.search).get("league")),mode="active",lastFetch=0,sortBy="score";
const selections=new Map();const selectionKey=()=>league+":"+mode;
const boardCache=new Map();
try{const savedSort=localStorage.getItem("cf-priority-sort");if(savedSort==="score"||savedSort==="soonest")sortBy=savedSort}catch{}
const youtube=setupYoutube(()=>events.find(e=>String(e.id)===game.value),config,()=>league);
try{let saved=JSON.parse(localStorage.getItem("cf-live-settings-v2")||"{}");for(let k of settingKeys)if(saved[k]!==undefined)$(k).value=saved[k];for(let k of ["ticker","court","music","sfx"])if(typeof saved[k]==="boolean")$(k).checked=saved[k]}catch{}
function config(){return {theme:$("theme").value,interval:$("interval").value,density:$("density").value,ticker:$("ticker").checked,court:$("court").checked,music:$("music").checked,mv:Number($("mv").value),sfx:$("sfx").checked,sv:Number($("sv").value)}}
const audition=createAudioPlayer({settings:config(),preview:true,onError:()=>{$("audio-feedback").textContent="Audio preview unavailable. Try again."}});
function updateAudioControls(){
 const c=config();audition.update(c);$("mv-value").textContent=c.mv+"%";$("sv-value").textContent=c.sv+"%";
 $("music-preview").disabled=!c.music||c.mv===0;$("sfx-preview").disabled=!c.sfx||c.sv===0;
 $("music-preview").textContent=audition.playing?"Stop music":"Preview music";
}
function stopAudition(){audition.stopMusic();updateAudioControls()}
$("music-preview").onclick=async()=>{if(audition.playing){stopAudition();$("audio-feedback").textContent="Music preview stopped."}else{const ok=await audition.startMusic();updateAudioControls();$("audio-feedback").textContent=ok?"Playing background music at selected volume.":"Audio preview could not start."}};
$("sfx-preview").onclick=async()=>{const ok=await audition.testCue();$("audio-feedback").textContent=ok?"Gentle three-point notification.":"Audio preview could not start."};
function url(sample,previewMode=false){let u=new URL(league==="nba"?"match.html":"football.html",location.href);if(league!=="nba")u.searchParams.set("league",league);let c=config();u.searchParams.set("v","2");for(let k in c){if(previewMode&&["music","mv","sfx","sv"].includes(k))continue;u.searchParams.set(k,typeof c[k]==="boolean"?(c[k]?"1":"0"):c[k])}if(previewMode)u.searchParams.set("preview","1");if(sample)u.searchParams.set("sample",sample);else {u.searchParams.set("game",game.value);u.searchParams.set("date",eventDate(events.find(e=>String(e.id)===game.value)))}return u.href}
function sync(){highlightRanking();try{localStorage.setItem("cf-live-settings-v2",JSON.stringify(config()))}catch{}updateAudioControls();if(game.value&&events.some(e=>String(e.id)===game.value)){let next=url(undefined,true);if(preview.src!==next)preview.src=next;$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=false;selections.set(selectionKey(),game.value);youtube.selectionChanged(league+":"+game.value);$("previewstatus").textContent=mode==="results"?"Final game report":"Match feed · active"}else{$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true;preview.src="about:blank";$("previewstatus").textContent="No active matchup";youtube.selectionChanged("")}}
updateAudioControls();
function logoFor(team){const u=leagueLogo(team,league);return u?'<img src="'+esc(u)+'" alt="" loading="lazy">':""}
function rankLabel(item){return item.score===null?item.tier:item.score+"% · "+item.tier}
function rankTitle(item){const c=item.components;if(!c)return item.reason;return "Estimated score "+item.score+"/100. Editorial team appeal "+c.appeal+"/100, records "+c.quality+"/100, matchup balance "+c.balance+"/100, tip-off time "+c.time+"/100."+(c.rivalry?" Rivalry bonus.":"")+(c.recordsKnown?"":" Missing records use a neutral estimate.")}
function highlightRanking(){for(const el of $("priority-list").querySelectorAll("button[data-game]")){let chosen=el.dataset.game===game.value;el.classList.toggle("active",chosen);el.setAttribute("aria-pressed",String(chosen))}}
function renderRanking(){
 const root=$("priority-list");
 if(!rankings.length){root.innerHTML='<p class="muted">'+esc(emptyMessage())+'</p>';return}
 root.innerHTML=rankings.map(item=>{
  const e=item.event,c=competition(e),[a,b]=ordered(c);const score=item.score;
  const value=score===null?"—":score+"%";
  const level=item.level||"closed",pre=state(c)==="pre",start=scheduledStart(e);
  const countdown=pre?'<div class="priority-timing"><span class="priority-local-time">'+esc(item.localTime)+'</span><span class="priority-countdown" role="timer" aria-live="off" data-countdown="'+(start??"")+'">'+esc(countdownText(start))+'</span></div>':"";
  const context=pre?'<div class="priority-context"><span>Scheduled</span><span>'+esc(item.reason)+'</span></div>':'<div class="priority-context"><span>'+esc(item.status)+'</span><span>'+esc(item.reason)+'</span></div>';
  return '<button type="button" class="priority-item '+level+'" data-game="'+esc(String(e.id))+'" aria-pressed="false" title="'+esc(rankTitle(item))+'"><div class="priority-match">'+logoFor(a.team)+'<strong>'+esc(leagueCode(a.team,league))+'</strong><span class="match-vs">vs</span>'+logoFor(b.team)+'<strong>'+esc(leagueCode(b.team,league))+'</strong></div><div class="priority-score"><strong>'+esc(value)+'</strong><span>'+esc(item.tier)+'</span></div>'+context+countdown+(!pre&&mode==="active"&&item.localTime!==item.status?'<div class="priority-schedule">'+esc("Scheduled · "+item.localTime)+'</div>':'')+'<div class="priority-meter"><i style="width:'+(score??0)+'%"></i></div></button>'
 }).join("");
 for(const el of root.querySelectorAll("button[data-game]"))el.onclick=()=>{game.value=el.dataset.game;sync();};
 highlightRanking();
}
function updateCountdowns(){
 const now=Date.now();
 for(const el of $("priority-list").querySelectorAll("[data-countdown]")){
  const value=countdownText(el.dataset.countdown,now);
  if(el.textContent!==value)el.textContent=value;
 }
}
function rebuildGameOptions(chosen){
 game.textContent="";
 for(const item of rankings){
  const [a,b]=ordered(competition(item.event)),pre=state(competition(item.event))==="pre";
  const title=(league==="nba"?leagueCode(a.team,league):a.team.displayName||leagueCode(a.team,league))+" @ "+(league==="nba"?leagueCode(b.team,league):b.team.displayName||leagueCode(b.team,league))+" — "+(pre?item.localTime:item.status)+(item.score===null?"":" · "+item.score+"%");
  game.add(new Option(title,String(item.event.id)));
 }
 game.value=rankings.some(x=>String(x.event.id)===chosen)?chosen:String(rankings[0]?.event.id??"");
}
function setRankTimestamp(partial=false){$("priority-updated").textContent=(partial?"Partial feed · ":"Updated ")+casablancaTime(Date.now());}
function emptyMessage(){return mode==="active"?"No live games or games starting within 5 hours.":mode==="next24"?"No upcoming games in the next 24 hours.":mode==="upcoming"?"No upcoming games in the next 7 days.":"No completed games within the past 7 days."}
function setWorkspace(){
 const label=leagueInfo(league).label,football=league!=="nba";
 for(const b of document.querySelectorAll("[data-league]")){const active=b.dataset.league===league;b.classList.toggle("selected",active);b.setAttribute("aria-pressed",String(active))}
 $("priority-title").textContent=label+(mode==="results"?" results":" match priorities");$("priority-subtitle").textContent=(mode==="active"?"Live and starting within 5 hours · estimated live potential":mode==="next24"?"Upcoming within 24 hours · estimated live potential":mode==="upcoming"?"Next 7 days · estimated live potential":"Completed games · past 7 days")+" · Casablanca time";
 $("ticker-label").textContent="Show other "+label+" games in the ticker";$("court-label").textContent=football?"Show drive position on football field":"Show shot location inside play-by-play";
 $("preview-pre-label").textContent=football?"Team records, season leaders, matchup and injury report when available.":"Season leaders, team statistics, injury report, last five, season series.";
 $("preview-live-label").textContent=football?"Field position, scoring drives, passing, rushing, receiving and team statistics.":"Full play-by-play, shot locations, larger player photos, rotating roster, quarter scores, team comparisons.";
 $("sample-actions").hidden=football;$("schedule-mode").value=mode;$("priority-sort-wrap").hidden=mode==="results";$("priority-sort").value=sortBy;
}
async function refresh({quiet=false,force=false}={}){
 if(loadingBoard&&!force)return;const e=++epoch,l=league,m=mode,chosen=game.value||selections.get(selectionKey());loadingBoard=true;lastFetch=Date.now();
 if(!quiet){game.innerHTML="<option value=''>Loading matches…</option>";$("loadmessage").textContent="Checking "+leagueInfo(l).label+" schedule…";$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true;$("priority-updated").textContent="Loading…";$("priority-list").innerHTML='<p class="muted">Fetching matchups…</p>';}
 const dates=scheduleDates(m),boards=[],failures=[];
 for(let i=0;i<dates.length;i+=4){const batch=dates.slice(i,i+4),results=await Promise.allSettled(batch.map(async d=>{const key=l+":"+d,old=boardCache.get(key);if(quiet&&m!=="active"&&old&&Date.now()-old.at<120000)return old.data;const v=await loadLeagueBoard(d,l);if(!Array.isArray(v?.events))throw Error("Missing events");boardCache.set(key,{data:v,at:Date.now()});return v}));if(epoch!==e)return;results.forEach((r,j)=>{if(r.status==="fulfilled")boards.push(r.value);else{failures.push(batch[j]);const prev=boardCache.get(l+":"+batch[j]);if(prev)boards.push(prev.data)}});}
 if(epoch!==e)return;loadingBoard=false;
 if(!boards.length){events=[];rankings=[];game.innerHTML="<option value=''>Schedule unavailable</option>";$("loadmessage").textContent="Feed unavailable. Try Refresh.";$("conn").textContent="Feed unavailable";$("priority-updated").textContent="Unavailable";$("priority-list").innerHTML='<p class="muted">Match data unavailable. Try Refresh.</p>';sync();return}
 const now=Date.now();events=scheduleEvents(boards,m,now);rankings=sortPriorities(rankLeague(events,l,m,now),m,sortBy);game.textContent="";
 if(!events.length){game.add(new Option("No available matchups",""));$("loadmessage").textContent=emptyMessage()+(failures.length?" (partial feed)":"")}
 else{
 rebuildGameOptions(chosen);
 const live=events.filter(x=>eventWindow(x,now)==="live").length;$("loadmessage").textContent=(m==="active"?live+" live · "+(events.length-live)+" upcoming within 5h":events.length+(m==="results"?" completed games":" upcoming games"))+(failures.length?" · partial feed":"");
 }
 $("conn").textContent=failures.length===dates.length?"Stale · last known":failures.length?"Partial feed":"Feed connected";renderRanking();setRankTimestamp(failures.length>0);sync();
}
function changeWorkspace(l,m){if(l===league&&m===mode)return;if(game.value)selections.set(selectionKey(),game.value);league=l;mode=m;events=[];rankings=[];game.textContent="";sync();setWorkspace();const u=new URL(location.href);u.searchParams.set("league",league);history.replaceState(null,"",u);void refresh({force:true})}
for(const b of document.querySelectorAll("[data-league]"))b.onclick=()=>changeWorkspace(leagueKey(b.dataset.league),"active");
$("schedule-mode").onchange=()=>changeWorkspace(league,$("schedule-mode").value);
$("priority-sort").onchange=()=>{
 sortBy=$("priority-sort").value==="score"?"score":"soonest";
 try{localStorage.setItem("cf-priority-sort",sortBy)}catch{}
 if(!rankings.length||(loadingBoard&&!game.value))return;
 const chosen=game.value;
 rankings=sortPriorities(rankings,mode,sortBy);
 rebuildGameOptions(chosen);renderRanking();
};
$("refresh").onclick=()=>refresh({force:true});game.onchange=sync;for(let k of [...settingKeys,"ticker","court","music","sfx"])$(k).onchange=sync;for(let k of ["mv","sv"])$(k).oninput=sync;
$("open").onclick=()=>{stopAudition();window.open(url(),"_blank","noopener")};$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(url());$("feedback").textContent="OBS URL copied."}catch{$("feedback").textContent=url()}};$("replay").onclick=()=>{stopAudition();window.open(url("live"),"_blank","noopener")};$("pregame").onclick=()=>{stopAudition();window.open(url("pre"),"_blank","noopener")};
setWorkspace();refresh();
const countdownTimer=setInterval(updateCountdowns,1000);
const rankingTimer=setInterval(()=>{if(mode==="active"||Date.now()-lastFetch>=120000)refresh({quiet:true})},30000);
addEventListener("visibilitychange",()=>{if(!document.hidden){updateCountdowns();refresh({quiet:true})}});
addEventListener("pagehide",()=>{clearInterval(rankingTimer);clearInterval(countdownTimer);audition.stop()});
