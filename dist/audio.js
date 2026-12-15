import {competition,state} from "./data.js";

export const MUSIC_PATH="audio/yo-picasso.mp3";
export const DEFAULT_AUDIO={music:true,mv:15,sfx:true,sv:14};
const CUES={basket:"audio/basket.wav",three:"audio/three.wav",quarter:"audio/quarter.wav",final:"audio/final.wav"};
const clamp=(v,fallback)=>v===null||v===undefined||v===""?fallback:Number.isFinite(Number(v))?Math.max(0,Math.min(100,Number(v))):fallback;
export function audioSettings(q){
 return {music:q.get("music")!=="0",mv:clamp(q.get("mv"),DEFAULT_AUDIO.mv),
 sfx:q.get("sfx")!=="0",sv:clamp(q.get("sv"),DEFAULT_AUDIO.sv)};
}
export function cueForPlay(p,sport="basketball"){
 const label=[p.type?.text,p.shortDescription,p.text].filter(Boolean).join(" ");
 if(sport==="football"){if(/end (?:of (?:the )?)?(?:quarter|period|half|regulation)|halftime/i.test(label))return "quarter";if(p.scoringPlay===true||p.scoringPlay===1){if(Number(p.scoreValue)===6||/touchdown/i.test(label))return "three";if(Number(p.scoreValue)===3||/field goal good/i.test(label))return "basket"}return null;}
 if(/\bend of (?:the )?(?:\d+(?:st|nd|rd|th) |first |second |third |fourth )?(?:quarter|period|overtime)\b|\bend of (?:half|regulation)\b|\bhalftime\b/i.test(label))return "quarter";
 if(p.scoringPlay===true||p.scoringPlay===1){let n=Number(p.scoreValue);if(n===3)return "three";if(n===2)return "basket"}
 return null;
}
function keyFor(p){return String(p.id??p.sequenceNumber??[p.period?.number,p.clock?.displayValue,p.text].join("|"))}
function seqFor(p){const s=String(p.sequenceNumber??"");return /^\d+$/.test(s)?BigInt(s):null;}
function maxSeq(plays){let m=null;for(const p of plays){const v=seqFor(p);if(v!==null&&(m===null||v>m))m=v}return m;}
// Pure state machine. No notifications for historical plays, initial load, unchanged
// polls or recovery backlogs. One calm cue per update, with a minimum gap.
export function createCueTracker(sport="basketball"){
 let initialized=false,previousState="",previousPeriod=0,seen=new Set(),high=null,lastSeenAt=0,lastCueAt=-Infinity,lastQuarterAt=-Infinity;
 return {
  observe(d,{recovered=false,now=Date.now()}={}){
   const c=competition(d),nextState=state(c),period=Number(c?.status?.period||0),plays=Array.isArray(d?.plays)?d.plays:[];
   const base=()=>{for(const p of plays)seen.add(keyFor(p));while(seen.size>3000)seen.delete(seen.values().next().value);const next=maxSeq(plays);if(next!==null&&(high===null||next>high))high=next;previousState=nextState;previousPeriod=period;lastSeenAt=now;initialized=true;};
   if(!initialized||recovered||now-lastSeenAt>60000){base();return null}
   let cue=null;
   if(previousState==="in"&&nextState==="post")cue="final";
   else if(nextState==="in"){
    if(previousState==="pre")cue="quarter";
    else if(period>previousPeriod&&now-lastQuarterAt>18000)cue="quarter";
    const fresh=plays.filter(p=>{const seq=seqFor(p);return !seen.has(keyFor(p))&&(seq===null||high===null||seq>high);});
    let picks=fresh.map(p=>cueForPlay(p,sport)).filter(Boolean);
    if(picks.includes("quarter")&&now-lastQuarterAt>18000)cue="quarter";
    else if(!cue&&picks.includes("three"))cue="three";
    else if(!cue&&picks.includes("basket"))cue="basket";
   }
   base();
   if(!cue)return null;
   if(now-lastCueAt<(cue==="quarter"||cue==="final"?1600:5200))return null;
   lastCueAt=now;if(cue==="quarter")lastQuarterAt=now;
   return cue;
  }
 };
}
export function createAudioPlayer({settings=DEFAULT_AUDIO,preview=false,sport="basketball",onBlocked=()=>{},onReady=()=>{},onError=()=>{}}={}){
 let config={...DEFAULT_AUDIO,...settings},closed=false,cueAudio=null,background=null,blocked=false;
 const tracker=createCueTracker(sport);
 const media=()=>{if(!background){background=new Audio(MUSIC_PATH);background.id="match-background-music";background.preload="auto";background.loop=true;background.hidden=true;background.setAttribute("aria-hidden","true");document.body.appendChild(background)}return background};
 function showBlocked(){if(closed||preview)return;blocked=true;onBlocked();}
 function activate(){if(closed||preview)return;blocked=false;onReady()}
 function report(err){if(err?.name==="NotAllowedError")showBlocked();else if(err?.name!=="AbortError")onError(err);}
 async function startMusic(){if(closed||!config.music||config.mv===0)return false;let el=media();el.volume=clamp(config.mv,15)/100;try{await el.play();activate();return true}catch(e){report(e);return false}}
 async function playCue(kind,force=false){if(closed||!config.sfx||config.sv===0||!CUES[kind])return false;
  if(cueAudio){cueAudio.pause();cueAudio=null}
  let el=new Audio(CUES[kind]);cueAudio=el;el.preload="auto";el.volume=clamp(config.sv,14)/100;
  try{await el.play();if(cueAudio===el)activate();return true}catch(e){report(e);return false}}
 function update(next){config={...config,...next};if(background){background.volume=clamp(config.mv,15)/100;if(!config.music||!config.mv)background.pause()}if(cueAudio){cueAudio.volume=clamp(config.sv,14)/100;if(!config.sfx||!config.sv)cueAudio.pause()}}
 return {
  async start(){if(closed||preview)return false;if(config.music&&config.mv>0)return startMusic();return true},
  async unlock(){if(closed)return false;let musicPromise=config.music&&config.mv>0?startMusic():Promise.resolve(false);let cuePromise=config.sfx&&config.sv>0&&(!config.music||config.mv<=0)?playCue("basket",true):Promise.resolve(false);let [musicOkay,cueOkay]=await Promise.all([musicPromise,cuePromise]);return musicOkay||cueOkay;},
  observe(d,options){let cue=tracker.observe(d,options);if(!preview&&cue&&config.sfx)void playCue(cue)},
  update,
  startMusic,
  stopMusic(){background?.pause()},
  get playing(){return !!background&&!background.paused},
  testCue(){return playCue("three",true)},
  stop(){closed=true;if(background){background.pause();background.remove();background=null}if(cueAudio){cueAudio.pause();cueAudio=null}}
 };
}
