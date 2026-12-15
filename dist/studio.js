import {loadBoard,competition,state,ordered,teamCode,safeLogo,esc} from "./data.js";
import {setupYoutube} from "./youtube.js";
import {rankedMatches} from "./potential.js";
import {windowDates,windowEvents,eventDate,eventWindow,windowStatus} from "./window.js";
import {createAudioPlayer} from "./audio.js";
const $=id=>document.getElementById(id),game=$("game"),preview=$("preview"),settingKeys=["theme","interval","density","mv","sv"];
let events=[],rankings=[],epoch=0,loadingBoard=false;
const boardCache=new Map();
const youtube=setupYoutube(()=>events.find(e=>String(e.id)===game.value),config);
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
function url(sample,previewMode=false){let u=new URL("match.html",location.href);let c=config();u.searchParams.set("v","2");for(let k in c){if(previewMode&&["music","mv","sfx","sv"].includes(k))continue;u.searchParams.set(k,typeof c[k]==="boolean"?(c[k]?"1":"0"):c[k])}if(previewMode)u.searchParams.set("preview","1");if(sample)u.searchParams.set("sample",sample);else {u.searchParams.set("game",game.value);u.searchParams.set("date",eventDate(events.find(e=>String(e.id)===game.value)))}return u.href}
function sync(){highlightRanking();try{localStorage.setItem("cf-live-settings-v2",JSON.stringify(config()))}catch{}updateAudioControls();if(game.value&&events.some(e=>String(e.id)===game.value)){let next=url(undefined,true);if(preview.src!==next)preview.src=next;$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=false;youtube.selectionChanged(game.value);$("previewstatus").textContent="Match feed · active"}else{$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true;preview.src="about:blank";$("previewstatus").textContent="No active matchup";youtube.selectionChanged("")}}
updateAudioControls();
function logoFor(team){const u=safeLogo(team);return u?'<img src="'+esc(u)+'" alt="" loading="lazy">':""}
function rankLabel(item){return item.score===null?item.tier:item.score+"% · "+item.tier}
function rankTitle(item){const c=item.components;if(!c)return item.reason;return "Estimated score "+item.score+"/100. Editorial team appeal "+c.appeal+"/100, records "+c.quality+"/100, matchup balance "+c.balance+"/100, tip-off time "+c.time+"/100."+(c.rivalry?" Rivalry bonus.":"")+(c.recordsKnown?"":" Missing records use a neutral estimate.")}
function highlightRanking(){for(const el of $("priority-list").querySelectorAll("button[data-game]")){let chosen=el.dataset.game===game.value;el.classList.toggle("active",chosen);el.setAttribute("aria-pressed",String(chosen))}}
function renderRanking(){
 const root=$("priority-list");
 if(!rankings.length){root.innerHTML='<p class="muted">No live games or games starting in the next 5 hours.</p>';return}
 root.innerHTML=rankings.map(item=>{
  const e=item.event,[a,b]=ordered(competition(e));const score=item.score;
  const value=score===null?"—":score+"%";
  const level=item.level||"closed";
  return '<button type="button" class="priority-item '+level+'" data-game="'+esc(String(e.id))+'" aria-pressed="false" title="'+esc(rankTitle(item))+'"><div class="priority-match">'+logoFor(a.team)+'<strong>'+esc(teamCode(a.team.abbreviation))+'</strong><span class="match-vs">vs</span>'+logoFor(b.team)+'<strong>'+esc(teamCode(b.team.abbreviation))+'</strong></div><div class="priority-score"><strong>'+esc(value)+'</strong><span>'+esc(item.tier)+'</span></div><div class="priority-context"><span>'+esc(item.status)+'</span><span>'+esc(item.reason)+'</span></div><div class="priority-meter"><i style="width:'+(score??0)+'%"></i></div></button>'
 }).join("");
 for(const el of root.querySelectorAll("button[data-game]"))el.onclick=()=>{game.value=el.dataset.game;sync();};
 highlightRanking();
}
function setRankTimestamp(partial=false){let t=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"}).format(new Date());$("priority-updated").textContent=(partial?"Partial feed · ":"Updated ")+t+" ET";}
async function refresh({quiet=false}={}){
 if(loadingBoard)return;let e=++epoch,old=game.value;loadingBoard=true;
 if(!quiet){game.innerHTML="<option value=''>Loading matches…</option>";$("loadmessage").textContent="Checking live and upcoming matches…";$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true;$("priority-updated").textContent="Loading…";$("priority-list").innerHTML='<p class="muted">Fetching matchups…</p>';}
 try{
  const dates=windowDates();
  const results=await Promise.allSettled(dates.map(d=>loadBoard(d)));
  if(e!==epoch)return;
  let failures=0;
  results.forEach((r,i)=>{if(r.status==="fulfilled"&&Array.isArray(r.value?.events))boardCache.set(dates[i],r.value);else failures++});
  for(const key of boardCache.keys())if(!dates.includes(key))boardCache.delete(key);
  if(failures===dates.length)throw Error("NBA schedule feed unavailable");
  const now=Date.now(),chosen=quiet?game.value:old;
  events=windowEvents(dates.map(d=>boardCache.get(d)),now);
  rankings=rankedMatches(events).map(item=>({...item,status:windowStatus(item.event,now)||item.status}));game.textContent="";
  if(!events.length){game.add(new Option("No live or upcoming games",""));$("loadmessage").textContent="No live games or games starting within 5 hours."+(failures?" (partial feed)":"")}
  else{
   for(let item of rankings){let x=item.event,c=competition(x),[a,b]=ordered(c);let title=teamCode(a.team.abbreviation)+" @ "+teamCode(b.team.abbreviation)+" — "+item.status+" · "+(item.score===null?"No live score":item.score+"%");game.add(new Option(title,String(x.id)))}
   game.value=events.some(x=>String(x.id)===chosen)?chosen:String(rankings.find(x=>x.score!==null&&state(competition(x.event))==="in")?.event.id??rankings.find(x=>x.score!==null)?.event.id??rankings[0].event.id);
   const live=events.filter(x=>eventWindow(x,now)==="live").length;
   $("loadmessage").textContent=live+" live · "+(events.length-live)+" upcoming within 5h"+(failures?" · partial feed":"");
  }
  $("conn").textContent=failures?"Partial feed":"Feed connected";renderRanking();setRankTimestamp(failures>0);sync();
 }catch(err){if(e!==epoch)return;if(quiet&&rankings.length){
  const now=Date.now();events=events.filter(x=>eventWindow(x,now));rankings=rankedMatches(events).map(item=>({...item,status:windowStatus(item.event,now)||item.status}));
  for(const opt of [...game.options]){const item=rankings.find(x=>String(x.event.id)===opt.value);if(!item)opt.remove();else{const [a,b]=ordered(competition(item.event));opt.textContent=teamCode(a.team.abbreviation)+" @ "+teamCode(b.team.abbreviation)+" — "+item.status+" · "+item.score+"%"}}
  if(!events.length)game.add(new Option("No confirmed matches",""));
  else if(!game.value)game.value=String(rankings[0].event.id);
  $("priority-updated").textContent="Stale · last known";$("conn").textContent="Feed unavailable";$("loadmessage").textContent="Last known schedule · refresh pending";renderRanking();sync();return}events=[];rankings=[];game.innerHTML="<option value=''>Schedule unavailable</option>";$("loadmessage").textContent="Feed unavailable — "+err.message+". Try Refresh or open a recorded sample.";$("conn").textContent="Feed unavailable";$("previewstatus").textContent="Recorded preview";$("priority-list").innerHTML='<p class="muted">Live match data unavailable. Try Refresh.</p>';$("priority-updated").textContent="Unavailable";sync()}
 finally{if(e===epoch)loadingBoard=false;}
}
$("refresh").onclick=()=>refresh();game.onchange=sync;for(let k of [...settingKeys,"ticker","court","music","sfx"])$(k).onchange=sync;for(let k of ["mv","sv"])$(k).oninput=sync;
$("open").onclick=()=>{stopAudition();window.open(url(),"_blank","noopener")};$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(url());$("feedback").textContent="OBS URL copied."}catch{$("feedback").textContent=url()}};$("replay").onclick=()=>{stopAudition();window.open(url("live"),"_blank","noopener")};$("pregame").onclick=()=>{stopAudition();window.open(url("pre"),"_blank","noopener")};
refresh();
const rankingTimer=setInterval(()=>refresh({quiet:true}),30000);
addEventListener("visibilitychange",()=>{if(!document.hidden)refresh({quiet:true})});
addEventListener("pagehide",()=>{clearInterval(rankingTimer);audition.stop()});
