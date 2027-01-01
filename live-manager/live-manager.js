"use strict";
const $=id=>document.getElementById(id), qs=new URLSearchParams(location.search);
const local=location.hostname==="127.0.0.1"&&location.port==="8765";
const zone="Africa/Casablanca", fmt=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function parts(t){const p=Object.fromEntries(fmt.formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute}
function parseMorocco(s){if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s))throw Error("Choose an end date and time.");const base=Date.parse(s+"Z");const matches=[];for(let m=-180;m<=180;m+=15){let t=base+m*60000;if(parts(t)===s)matches.push(t)}if(matches.length!==1)throw Error("Time is ambiguous or does not exist in Morocco. Choose another time.");return matches[0]/1000}
const timeText=s=>s?parts(s*1000).replace("T"," · ")+" Morocco":"—";
const pending=j=>j&&["armed","retry","ending"].includes(j.status);
const now=()=>Date.now()/1000;
const seed=()=>({local:false,connected:true,channel:"Flagged Out · simulated",configured:false,usage:0,last_refresh:null,live:[{id:"demo1",title:"Lakers vs Celtics",started:""},{id:"demo2",title:"Warriors vs Nuggets",started:""},{id:"demo3",title:"Chiefs vs Bills",started:""},{id:"demo4",title:"Bulls vs Heat",started:""}],jobs:[{id:"demo1",title:"Lakers vs Celtics",mode:"time",status:"armed",due:now()+3600},{id:"demo2",title:"Warriors vs Nuggets",mode:"time",status:"armed",due:now()+5400},{id:"demo3",title:"Chiefs vs Bills",mode:"time",status:"armed",due:now()+7200}]});
if(!local){const u=new URL($("local").href);for(const k of ["league","game"])if(qs.has(k))u.searchParams.set(k,qs.get(k));$("local").href=u.href}
let state=local?null:seed(), busy=false, selected=null, match=null, rdpPair=null;
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function button(label,cls,fn){const b=el("button",cls,label);b.type="button";b.disabled=busy;b.onclick=fn;return b}
function say(t){$("message").textContent=t||""}
function jobFor(id){return state.jobs.find(j=>j.id===id&&pending(j))}
function statusLabel(j){return ({armed:"Scheduled",retry:"Retrying",ending:"Ending",completed:"Ended",cancelled:"Cancelled",blocked:"Needs review"})[j.status]||j.status}
function timer(due){const s=Math.max(0,Math.ceil(due-now()));return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(x=>String(x).padStart(2,"0")).join(":")}
function render(){
 if(!state)return;
 $("connection").textContent=local?(state.connected?state.channel:"Connect your YouTube channel"):"Demo only · simulated live broadcasts";
 $("notice").textContent=local?(state.notice||"Real YouTube controls are available only on this RDP. Refresh the list manually."):"This preview uses simulated streams. No YouTube request or real End Live is sent.";
 $("connect").hidden=!local;$("connect").disabled=busy||!state.configured;$("connect").textContent=state.connected?"Reconnect YouTube":"Connect YouTube";
 $("local").hidden=local;$("download").hidden=local;$("back").href=local?"https://flagged-out-v2.giftedhoneydew2.chatgpt.site":"index.html";
 $("worker-status").textContent=local?"● Local worker running":"● Demo preview";
 $("connection-status").textContent=local?(state.connected?"Connected":state.configured?"Ready":"Not connected"):"Demo";
 $("connection-status").className="status "+(local&&state.connected?"":local?"warn":"neutral");
 $("credential-area").hidden=!local||state.connected||state.configured;
 $("connect-area").hidden=!local;
 $("manual-setup").hidden=!local;
 $("remote-setup").hidden=!local;
 $("pair-export").disabled=busy||!state.connected;
 $("pair-import").disabled=busy||!rdpPair;
 $("pair-generate").disabled=busy;
 $("pair-cancel").disabled=busy||!rdpPair;
 $("setup-note").textContent="Alternatively copy the Desktop OAuth JSON here as client_secret.json.";
 $("setup-path").textContent=state.setup_path||"";
 $("import").disabled=busy||!$("oauth-file").files.length;
 $("refresh").disabled=busy||(local&&!state.connected);
 const active=state.live.filter(i=>!state.jobs.some(j=>j.id===i.id&&j.status==="completed"));
 $("active").textContent=active.length;$("scheduled").textContent=active.filter(i=>jobFor(i.id)).length;$("unscheduled").textContent=active.filter(i=>!jobFor(i.id)).length;$("quota").textContent=state.usage;
 $("refresh-info").textContent="Manual refresh only · "+(state.last_refresh?"Last refreshed "+timeText(state.last_refresh):"Not refreshed yet");
 $("list").replaceChildren();$("history").replaceChildren();
 if(!active.length)$("list").append(el("div","empty",local&&!state.connected?"Connect your YouTube channel to view your active broadcasts.":state.last_refresh?"No active broadcasts found. Refresh manually when you start a live.":"Click Refresh Active Lives to load your broadcasts."));
 for(const i of active){
  const j=jobFor(i.id), row=el("div","live-row"), detail=el("div","details"), act=el("div","actions");
  detail.append(el("div","live-badge","● LIVE · last refresh"),el("strong","",i.title),el("small","",i.id+(i.started?" · Started "+timeText(Date.parse(i.started)/1000):"")));
  if(j){const c=el("small","countdown",j.due?timeText(j.due)+" · "+timer(j.due):"Waiting for final · "+j.match+" + "+j.delay+" min");if(j.due)c.dataset.due=j.due;detail.append(c)}
  row.append(detail,el("span","status "+(j?"":"warn"),j?statusLabel(j):"Not scheduled"));
  act.append(button(j?"Edit schedule":"Schedule end","secondary",()=>openEditor(i,j)));
  if(j)act.append(button("Cancel","secondary",()=>cancel(i.id)));
  act.append(button("End now","danger",()=>endLive(i))); row.append(act);$("list").append(row);
 }
 if(!state.jobs.length)$("history").append(el("div","empty","No schedules yet."));
 for(const j of [...state.jobs].reverse()){
  const row=el("div","history-row"), detail=el("div","details");
  detail.append(el("strong","",j.title),el("small","",j.due?timeText(j.due):j.match?"Final · "+j.match+" + "+j.delay+" min":"No end time set"));
  if(j.message)detail.append(el("small","",j.message));
  row.append(detail,el("span","status "+(j.status==="blocked"?"bad":j.status==="cancelled"?"neutral":j.status==="retry"?"warn":""),statusLabel(j)));
  if(pending(j))row.append(button("Cancel","secondary",()=>cancel(j.id)));
  $("history").append(row);
 }
}
async function getState(){const r=await fetch("/api/state",{cache:"no-store"});if(!r.ok)throw Error("RDP manager not reachable.");return r.json()}
async function api(path,body){const r=await fetch("/api/"+path,{method:"POST",headers:{"Content-Type":"application/json","X-FO-CSRF":state.csrf},body:JSON.stringify(body||{})});const d=await r.json();if(!r.ok)throw Error(d.error||"Request failed");return d}
async function run(fn){if(busy)return;busy=true;render();say("");try{await fn()}catch(e){say(e.message)}finally{busy=false;render()}}
$("oauth-file").onchange=()=>{$("import").disabled=busy||!$("oauth-file").files.length;$("file-status").textContent=$("oauth-file").files.length?"File selected. Save to continue.":""};
$("import").onclick=()=>run(async()=>{const file=$("oauth-file").files[0];if(!file||file.size>12000)throw Error("Choose a valid Google Desktop OAuth JSON (maximum 12 KB).");let document;try{document=JSON.parse(await file.text())}catch{throw Error("Invalid JSON file.")}state=await api("setup",{document});$("oauth-file").value="";$("file-status").textContent="Credentials saved locally.";say("Credentials saved. Connect YouTube to continue.")});
$("copy-path").onclick=async()=>{try{await navigator.clipboard.writeText(state.setup_path);say("Setup folder copied.")}catch{say("Select and copy the folder path manually.")}};
function clock(){ $("clock").textContent=new Intl.DateTimeFormat("en-GB",{timeZone:zone,day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date())+" · Morocco";}
clock();setInterval(clock,1000);
async function copyPair(id,status){const field=$(id);if(!field.value)return;try{await navigator.clipboard.writeText(field.value);$(status).textContent="Copied. Paste on your other computer."}catch{field.focus();field.select();$(status).textContent="Press Ctrl+C to copy the selected code."}}
$("pair-copy").onclick=()=>copyPair("pair-request","pair-receive-status");
$("pair-copy-output").onclick=()=>copyPair("pair-output","pair-send-status");
$("pair-generate").onclick=()=>run(async()=>{
 rdpPair=await FOPairing.request();$("pair-request").value=rdpPair.code;$("pair-response").value="";
 $("pair-receive-status").textContent="No time limit. Keep this tab open; copy code to your personal PC.";
});
$("pair-cancel").onclick=()=>{rdpPair=null;$("pair-request").value="";$("pair-response").value="";$("pair-receive-status").textContent="Pairing cancelled. Generate a new code whenever ready.";render()};
$("pair-export").onclick=()=>run(async()=>{
 $("pair-output").value="";
 const target=await FOPairing.parseRequest($("pair-target").value);
 if(!confirm("Transfer authorization for "+state.channel+" to your own trusted RDP? Only paste a pairing code you generated yourself."))return;
 const payload=await api("pair-export",{confirmed:true});
 $("pair-output").value=await FOPairing.encrypt(target,payload);$("pair-target").value="";
 $("pair-send-status").textContent="Encrypted response ready. Copy it back to the RDP. Do not share it.";
});
$("pair-import").onclick=()=>run(async()=>{
 const payload=await FOPairing.decrypt(rdpPair,$("pair-response").value);
 if(!confirm("Import and verify YouTube channel: "+payload.name+" ("+payload.channel_id+")?"))return;
 state=await api("pair-import",{payload,confirmed:true});rdpPair=null;$("pair-request").value="";$("pair-response").value="";
 $("pair-receive-status").textContent="Connected. No Google login needed on this RDP. Refresh Active Lives.";
 say("Connection imported successfully.");
});
$("connect").onclick=()=>run(async()=>{const r=await api("connect",{});location.href=r.url});
$("refresh").onclick=()=>run(async()=>{if(local)state=await api("refresh",{});else{state.last_refresh=now();if(!state.live.some(i=>i.id==="demo5")&&!state.jobs.some(j=>j.id==="demo5"))state.live.push({id:"demo5",title:"Heat vs Spurs · newly detected",started:""});state.usage++}say(local?"Active lives refreshed.":"Demo: one newly detected live added.")});
async function cancel(id){if(!confirm("Cancel automatic end for this broadcast?"))return;await run(async()=>{if(local)state=await api("cancel",{id});else{const j=jobFor(id);if(j)j.status="cancelled"}})}
async function endLive(i){if(!confirm((local?"End this live on YouTube permanently?":"Simulate ending this live?")+"\n\n"+i.title+"\nID: "+i.id+"\n\nOther lives will not be ended."))return;await run(async()=>{if(local)state=await api("end",{id:i.id,confirmed:true});else{state.jobs=state.jobs.filter(j=>j.id!==i.id);state.jobs.push({id:i.id,title:i.title,due:now(),status:"completed",message:"Demo end confirmed."});state.usage+=2}})}
let editorEpoch=0,detectAttempted=false,candidates=[];
function titleLeague(title){const tail=title.split("|").slice(1).join("|");const hits=[...new Set((tail.match(/\b(?:NCAAM|NCAAF|WNBA|NBA|NFL)\b/gi)||[]).map(x=>x.toLowerCase()))];return hits.length===1?hits[0]:null}
function setConfirmedLabel(){ $("confirm-label").textContent=match&&$("mode").value==="final"?"I confirm this live corresponds to "+match.label+" and should end after the final result.":"I confirm this exact live should end automatically." }
function switchMode(){const final=$("mode").value==="final";$("by-time").hidden=final;$("by-final").hidden=!final;$("when").required=!final;$("event").required=final;$("confirm").checked=false;setConfirmedLabel();if(final&&!detectAttempted&&!$("event").value){detectAttempted=true;detectMatch()}}
function openEditor(i,j){editorEpoch++;selected=i;match=null;candidates=[];detectAttempted=false;$("candidate-wrap").hidden=true;$("match-candidates").replaceChildren();$("detect-info").textContent="Find the match from your YouTube title.";$("detect-error").textContent="";$("detect-match").disabled=false;$("verify-match").disabled=false;
 $("selected-title").textContent=i.title+" · "+i.id;$("mode").value=j?.mode||(titleLeague(i.title)?"final":"time");$("when").value=parts((j?.due||now()+3600)*1000);$("league").value=j?.league||titleLeague(i.title)||qs.get("league")||"nba";$("event").value=j?.event||"";$("delay").value=j?.delay??10;$("match-info").textContent="Verify the exact sports match before using final mode.";$("confirm").checked=false;$("editor-error").textContent="";$("editor").showModal();switchMode();if(j?.mode==="final"&&j.event)verifyMatch()}
$("mode").onchange=switchMode;$("close-editor").onclick=()=>$("editor").close();
$("editor").addEventListener("close",()=>{editorEpoch++;selected=null;match=null});
function resetMatch(){editorEpoch++;match=null;$("detect-error").textContent="";$("confirm").checked=false;setConfirmedLabel();$("match-info").textContent="Match changed. Verify again.";$("detect-match").disabled=false;$("verify-match").disabled=false}
$("league").onchange=resetMatch;$("event").oninput=resetMatch;
async function verifyMatch(){
 let raw=$("event").value.trim();if(raw.includes("://")){try{const u=new URL(raw);const id=u.searchParams.get("game"),l=u.searchParams.get("league");if(!id||!/^\d{1,15}$/.test(id))throw Error();raw=id;if(["nba","wnba","ncaam","nfl","ncaaf"].includes(l))$("league").value=l}catch{$("match-info").textContent="Paste a valid Flagged Out broadcast URL containing game=ID.";return}}
 $("event").value=raw;if(!/^\d{1,15}$/.test(raw)){$("match-info").textContent="Match ID is empty or invalid. Click Detect match from title, or paste your broadcast URL.";return}
 const epoch=++editorEpoch, league=$("league").value,event=raw;match=null;$("confirm").checked=false;setConfirmedLabel();$("verify-match").disabled=true;$("editor-error").textContent="";
 try{let m;if(local)m=await api("match",{league,event});else{if(!/^\d+$/.test(event))throw Error("Enter a numeric match ID (demo: 123).");m={label:"Simulated match "+event,status:"In progress"}}if(epoch!==editorEpoch)return;match={...m,league,event};$("match-info").textContent=match.label+" · "+match.status;setConfirmedLabel()}catch(e){if(epoch===editorEpoch){$("editor-error").textContent=e.message;$("match-info").textContent="Verification failed: "+e.message}}finally{if(epoch===editorEpoch)$("verify-match").disabled=false}}
$("verify-match").onclick=verifyMatch;
function candidateLabel(c){let date=c.date?new Intl.DateTimeFormat("en-GB",{timeZone:zone,day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(c.date))+" Morocco":"";return c.label+" · "+date+" · "+c.status}
async function chooseCandidate(c){$("league").value=c.league;$("event").value=c.event;await verifyMatch()}
async function detectMatch(){if(!selected)return;const epoch=++editorEpoch,id=selected.id;match=null;$("confirm").checked=false;setConfirmedLabel();$("detect-match").disabled=true;$("verify-match").disabled=true;$("candidate-wrap").hidden=true;$("detect-info").textContent="Checking sports schedule…";$("detect-error").textContent="";$("editor-error").textContent="";
 try{
  const result=local?await api("detect-match",{id}):{league:titleLeague(selected.title)||"nba",candidates:[],message:"Demo: enter a match ID to simulate verification."};
  if(epoch!==editorEpoch)return;
  if(result.league)$("league").value=result.league;
  candidates=result.candidates||[];$("detect-info").textContent=result.message;
  $("detect-match").disabled=false;$("verify-match").disabled=false;
  if(candidates.length===1&&!result.partial){$("detect-info").textContent="Detected: "+candidateLabel(candidates[0])+". Confirm below.";await chooseCandidate(candidates[0])}
  else if(candidates.length>0){$("match-candidates").replaceChildren(new Option("Select exact match…",""));for(let n=0;n<candidates.length;n++)$("match-candidates").add(new Option(candidateLabel(candidates[n]),String(n)));$("candidate-wrap").hidden=false;$("event").value="";$("match-info").textContent="Select the correct event before scheduling."}
 }catch(e){if(epoch===editorEpoch){$("detect-info").textContent="Automatic detection unavailable. Retry or paste the broadcast URL.";$("detect-error").textContent=e.message;$("editor-error").textContent=e.message}}
 finally{if(epoch===editorEpoch){$("detect-match").disabled=false;$("verify-match").disabled=false}}
}
$("detect-match").onclick=()=>{detectAttempted=true;detectMatch()};
$("match-candidates").onchange=()=>{const v=$("match-candidates").value;if(v!==""&&candidates[Number(v)])chooseCandidate(candidates[Number(v)]);else{$("event").value="";resetMatch()}};
$("schedule-form").onsubmit=async e=>{
 e.preventDefault();if(!selected||busy)return;$("editor-error").textContent="";
 try{
  const b={id:selected.id,mode:$("mode").value,confirmed:$("confirm").checked};
  if(!b.confirmed)throw Error("Confirm the selected live.");
  if(b.mode==="time"){b.due=parseMorocco($("when").value);if(b.due<=now()+5||b.due>now()+31*86400)throw Error("Select an end time within the next 31 days.")}
  else{if(!match||match.league!==$("league").value||match.event!==$("event").value)throw Error("Verify match first.");Object.assign(b,{league:match.league,event:match.event,match:match.label,delay:Number($("delay").value)})}
  busy=true;
  if(local)state=await api("arm",b);else{state.jobs=state.jobs.filter(j=>j.id!==b.id);state.jobs.push({...b,title:selected.title,status:"armed",due:b.due||null});}
  $("editor").close();say("End scheduled"+(local?".":" in demo only."));
 }catch(err){$("editor-error").textContent=err.message}finally{busy=false;render()}
};
if(local){getState().then(s=>{state=s;render()}).catch(e=>say(e.message));}
else render();
// Local state only: no YouTube call. No automatic list refresh.
const signature=s=>s?JSON.stringify({...s,now:0}):"";
setInterval(async()=>{if(busy)return;let before=signature(state);if(local){try{const next=await getState();if(busy)return;state=next}catch(e){say(e.message);return}}else{for(const j of state.jobs)if(pending(j)&&j.due&&j.due<=now()){j.status="completed";j.message="Simulated timer ended this live."}}
if(before!==signature(state))render();else for(const c of document.querySelectorAll("[data-due]")){const d=Number(c.dataset.due);c.textContent=timeText(d)+" · "+timer(d)}},2000);
