import {dayET,loadBoard,competition,state,ordered,teamCode,etTime} from "./data.js";
import {setupYoutube} from "./youtube.js";
import {createAudioPlayer,DEFAULT_AUDIO} from "./audio.js";
const $=id=>document.getElementById(id),date=$("date"),game=$("game"),preview=$("preview"),settingKeys=["theme","interval","density","mv","sv"];
let events=[],epoch=0,selected="";
const youtube=setupYoutube(()=>events.find(e=>String(e.id)===game.value),config);
date.value=dayET();try{let saved=JSON.parse(localStorage.getItem("cf-live-settings-v2")||"{}");for(let k of settingKeys)if(saved[k])$(k).value=saved[k];for(let k of ["ticker","court","music","sfx"])if(typeof saved[k]==="boolean")$(k).checked=saved[k]}catch{}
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
function url(sample,previewMode=false){let u=new URL("match.html",location.href);let c=config();u.searchParams.set("v","2");for(let k in c){if(previewMode&&["music","mv","sfx","sv"].includes(k))continue;u.searchParams.set(k,typeof c[k]==="boolean"?(c[k]?"1":"0"):c[k])}if(previewMode)u.searchParams.set("preview","1");if(sample)u.searchParams.set("sample",sample);else {u.searchParams.set("game",game.value);u.searchParams.set("date",date.value)}return u.href}
function sync(){try{localStorage.setItem("cf-live-settings-v2",JSON.stringify(config()))}catch{}updateAudioControls();if(game.value&&events.some(e=>String(e.id)===game.value)){let next=url(undefined,true);if(preview.src!==next)preview.src=next;$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=false;youtube.selectionChanged(game.value);$("previewstatus").textContent="Match feed · active"}else{$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true}}
updateAudioControls();
async function refresh(){let e=++epoch,old=game.value;game.innerHTML="<option value=''>Loading matches…</option>";$("loadmessage").textContent="Fetching NBA slate…";$("open").disabled=$("copy").disabled=$("youtube-generate").disabled=true;try{let d=await loadBoard(date.value);if(e!==epoch)return;events=(d.events||[]).filter(x=>competition(x));game.textContent="";if(!events.length){game.add(new Option("No games for this date",""));$("loadmessage").textContent="No games returned. Select another NBA slate date."}else {for(let x of events){let c=competition(x),[a,b]=ordered(c),s=state(c);let title=teamCode(a?.team?.abbreviation)+" @ "+teamCode(b?.team?.abbreviation)+" — "+(s==="in"?"LIVE "+a.score+"–"+b.score:s==="post"?"FINAL":etTime(x.date));game.add(new Option(title,x.id))}game.value=events.some(x=>String(x.id)===old)?old:events.find(x=>state(competition(x))==="in")?.id||events[0].id;$("loadmessage").textContent=events.length+" matchups · data received";$("conn").textContent="Feed connected";sync()}}catch(err){if(e!==epoch)return;events=[];game.innerHTML="<option value=''>Schedule unavailable</option>";$("loadmessage").textContent="Feed unavailable — "+err.message+". Try Refresh or open a recorded sample.";$("conn").textContent="Feed unavailable";$("previewstatus").textContent="Recorded preview"}}
$("refresh").onclick=refresh;date.onchange=refresh;game.onchange=sync;for(let k of [...settingKeys,"ticker","court","music","sfx"])$(k).onchange=sync;for(let k of ["mv","sv"])$(k).oninput=sync;
$("open").onclick=()=>{stopAudition();window.open(url(),"_blank","noopener")};$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(url());$("feedback").textContent="OBS URL copied."}catch{$("feedback").textContent=url()}};$("replay").onclick=()=>{stopAudition();window.open(url("live"),"_blank","noopener")};$("pregame").onclick=()=>{stopAudition();window.open(url("pre"),"_blank","noopener")};
refresh();
addEventListener("pagehide",()=>audition.stop());
