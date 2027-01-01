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
let state=local?null:seed(), busy=false, selected=null, match=null;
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
 $("setup-note").hidden=!local||state.configured;
 $("setup-note").textContent=local&&!state.configured?"Copy the Google Desktop OAuth JSON as client_secret.json into "+state.setup_path+" and restart the programme.": "";
 $("refresh").disabled=busy||(local&&!state.connected);
 const active=state.live.filter(i=>!state.jobs.some(j=>j.id===i.id&&j.status==="completed"));
 $("active").textContent=active.length;$("scheduled").textContent=active.filter(i=>jobFor(i.id)).length;$("unscheduled").textContent=active.filter(i=>!jobFor(i.id)).length;$("quota").textContent=state.usage;
 $("refresh-info").textContent="Manual refresh only · "+(state.last_refresh?"Last refreshed "+timeText(state.last_refresh):"Not refreshed yet");
 $("list").replaceChildren();$("history").replaceChildren();
 if(!active.length)$("list").append(el("div","empty","No active live cached. Click Refresh Active Lives."));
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
$("connect").onclick=()=>run(async()=>{const r=await api("connect",{});location.href=r.url});
$("refresh").onclick=()=>run(async()=>{if(local)state=await api("refresh",{});else{state.last_refresh=now();if(!state.live.some(i=>i.id==="demo5")&&!state.jobs.some(j=>j.id==="demo5"))state.live.push({id:"demo5",title:"Heat vs Spurs · newly detected",started:""});state.usage++}say(local?"Active lives refreshed.":"Demo: one newly detected live added.")});
async function cancel(id){if(!confirm("Cancel automatic end for this broadcast?"))return;await run(async()=>{if(local)state=await api("cancel",{id});else{const j=jobFor(id);if(j)j.status="cancelled"}})}
async function endLive(i){if(!confirm((local?"End this live on YouTube permanently?":"Simulate ending this live?")+"\n\n"+i.title+"\nID: "+i.id+"\n\nOther lives will not be ended."))return;await run(async()=>{if(local)state=await api("end",{id:i.id,confirmed:true});else{state.jobs=state.jobs.filter(j=>j.id!==i.id);state.jobs.push({id:i.id,title:i.title,due:now(),status:"completed",message:"Demo end confirmed."});state.usage+=2}})}
function switchMode(){const final=$("mode").value==="final";$("by-time").hidden=final;$("by-final").hidden=!final;$("when").required=!final;$("event").required=final}
function openEditor(i,j){selected=i;match=null;$("selected-title").textContent=i.title+" · "+i.id;$("mode").value=j?.mode||"time";$("when").value=parts((j?.due||now()+3600)*1000);$("league").value=j?.league||qs.get("league")||"nba";$("event").value=j?.event||qs.get("game")||"";$("delay").value=j?.delay??10;$("match-info").textContent="Verify the exact sports match before using final mode.";$("confirm").checked=false;$("editor-error").textContent="";switchMode();$("editor").showModal()}
$("mode").onchange=switchMode;$("close-editor").onclick=()=>$("editor").close();
function resetMatch(){match=null;$("match-info").textContent="Match changed. Verify again."}
$("league").onchange=resetMatch;$("event").oninput=resetMatch;
$("verify-match").onclick=async()=>{match=null;$("verify-match").disabled=true;$("editor-error").textContent="";try{if(local)match=await api("match",{league:$("league").value,event:$("event").value});else{if(!/^\d+$/.test($("event").value))throw Error("Enter a numeric match ID (demo: 123).");match={label:"Simulated match "+$("event").value,status:"In progress"}}$("match-info").textContent=match.label+" · "+match.status}catch(e){$("editor-error").textContent=e.message}finally{$("verify-match").disabled=false}};
$("schedule-form").onsubmit=async e=>{
 e.preventDefault();if(!selected||busy)return;$("editor-error").textContent="";
 try{
  const b={id:selected.id,mode:$("mode").value,confirmed:$("confirm").checked};
  if(!b.confirmed)throw Error("Confirm the selected live.");
  if(b.mode==="time"){b.due=parseMorocco($("when").value);if(b.due<=now()+5||b.due>now()+31*86400)throw Error("Select an end time within the next 31 days.")}
  else{if(!match)throw Error("Verify match first.");Object.assign(b,{league:$("league").value,event:$("event").value,match:match.label,delay:Number($("delay").value)})}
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
