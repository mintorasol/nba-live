import {competition,ordered,state,safeLogo,teamCode,color} from "./data.js";
import {leagueInfo,leagueKey,leagueLogo,leagueCode} from "./leagues.js";

export const FIXED_TAGS=[
 "nba","nba live","nba live scoreboard","nba live score","nba live scores","nba scoreboard","nba play by play","nba live updates","nba scores today","nba today","nba basketball","nba schedule","nba gamecast","basketball live scores","basketball live","live sports scores","nba game updates","nba regular season","nba standings","flagged out"
].join(", ");

const W=1280,H=720;
const code=t=>teamCode(t?.abbreviation);
const full=t=>t?.displayName||[t?.location,t?.name].filter(Boolean).join(" ")||code(t);
const short=t=>t?.name||t?.shortDisplayName||full(t).split(" ").at(-1);
const city=t=>t?.location||full(t).slice(0,Math.max(0,full(t).length-short(t).length)).trim();
const dateFormat=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",year:"numeric"});
const timeFormat=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"});
function dateInfo(event){const d=new Date(event.date||competition(event)?.date);return Number.isFinite(d.getTime())?{date:dateFormat.format(d),time:timeFormat.format(d)+" ET"}:{date:"NBA game day",time:"Time to be confirmed"}}
export function generateMetadata(event,{musicEnabled=true,league="nba"}={}){
 league=leagueKey(league);const label=leagueInfo(league).label,football=league!=="nba";
 const c=competition(event),[away,home]=ordered(c),a=away.team,b=home.team,final=state(c)==="post",d=dateInfo(event);
 let title=full(a)+" vs "+full(b)+(final?" | "+label+" Final Score, Stats & Game Recap":" LIVE | "+label+" Scores, Stats & Game Updates");
 if(title.length>100)title=full(a)+" vs "+full(b)+(final?" | "+label+" Final Score & Recap":" LIVE | "+label+" Scores & Stats");
 if(title.length>100)title=leagueCode(a,league)+" vs "+leagueCode(b,league)+(final?" | "+label+" Final Score & Recap":" LIVE | "+label+" Scores, Stats & Game Updates");
 const description=[
  (football?"🏈 ":"🏀 ")+title,
  "",
  (final?"Catch the final score and game statistics for ":"Follow the action as ")+full(a)+" take on "+full(b)+(final?".":" with live score updates, play-by-play events, and player statistics."),
  "",
  "📅 Match date: "+d.date,
  "⏰ Scheduled "+(football?"kickoff: ":"tip-off: ")+d.time,
  "",
  "On Flagged Out:",
  "• "+(final?"Final score and quarter-by-quarter results":"Live scoreboard and quarter-by-quarter scores"),
  football?"• Passing, rushing, receiving, touchdowns and player stats":"• Player points, assists, rebounds, steals and blocks",
  football?"• Play-by-play updates, scoring drives and field position when available":"• Play-by-play updates and shot locations when available",
  "• Team statistics, matchup insights and game coverage",
  "",
  "Subscribe to Flagged Out for "+label+" game updates and more "+(football?"football":"basketball")+" coverage.",
  "",
  "Independent scoreboard coverage. This "+(final?"video":"stream")+" does not show live "+label+" game footage or broadcast audio, and is not affiliated with the competition. Data updates are subject to provider availability and delay. Team graphics and player photos belong to their respective rights holders.",
  "",
  ...(musicEnabled?["Music: Yo Picasso — Verified Picasso (YouTube Audio Library).",""]:[]),
  football?(league==="nfl"?"#NFL #NFLLive #Football #FlaggedOut":"#NCAAF #CollegeFootball #CFB #FlaggedOut"):"#NBA #NBALiveScores #Basketball #FlaggedOut"
 ].join("\n");
 const tags=league==="nba"?FIXED_TAGS:league==="nfl"?["nfl","nfl live","nfl live scoreboard","nfl live scores","nfl scoreboard","nfl play by play","nfl game updates","nfl scores today","nfl football","nfl gamecast","nfl schedule","american football live","football live scores","nfl stats","nfl week","live sports scores","flagged out"].join(", "):["ncaaf","ncaaf live","ncaaf scoreboard","ncaaf live scores","college football","college football live","college football live scores","college football scoreboard","college football play by play","cfb live","cfb scores","ncaa football","college football schedule","college football stats","american football","live sports scores","flagged out"].join(", ");
 return {title,description,tags,date:d.date,time:d.time,final,league,label};
}
function image(src,ms=9000){return new Promise(resolve=>{if(!src){resolve(null);return}let im=new Image(),done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);resolve(v)};let timer=setTimeout(()=>finish(null),ms);im.crossOrigin="anonymous";im.onload=()=>finish(im.naturalWidth>1&&im.naturalHeight>1?im:null);im.onerror=()=>finish(null);im.src=src;})}
function rgb(hex){let c=hex.slice(1);return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16))}
function mix(c,d,p){let a=rgb(c),b=rgb(d);return "#"+a.map((v,i)=>Math.round(v*(1-p)+b[i]*p).toString(16).padStart(2,"0")).join("")}
function rounded(ctx,x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}}
function fitText(ctx,text,x,y,width,fontSize,weight=900,align="left",fill="#ffffff"){
 let fs=fontSize;ctx.font=weight+" "+fs+"px Arial, sans-serif";while(ctx.measureText(text).width>width&&fs>15){fs-=1;ctx.font=weight+" "+fs+"px Arial, sans-serif"}ctx.textAlign=align;ctx.textBaseline="alphabetic";ctx.fillStyle=fill;ctx.fillText(text,x,y);return fs
}
function contain(ctx,im,x,y,w,h){if(!im)return;let scale=Math.min(w/im.naturalWidth,h/im.naturalHeight),iw=im.naturalWidth*scale,ih=im.naturalHeight*scale;ctx.drawImage(im,x+(w-iw)/2,y+(h-ih)/2,iw,ih)}
function colorPair(a,b){let ca=color(a,"#154f93"),cb=color(b,"#b71f36");let av=rgb(ca),bv=rgb(cb),dist=Math.sqrt(av.reduce((s,x,i)=>s+(x-bv[i])**2,0));if(dist<105){const alt=/^[0-9a-f]{6}$/i.test(b?.alternateColor||"")?"#"+b.alternateColor:"#173c65";cb=alt}return [ca,cb]}
// Local photographic city-inspired artworks. No third-party photo endpoint is needed.
const CITY_TEAMS=new Set("ATL BOS BKN CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK OKC ORL PHI PHX POR SAC SAS TOR UTA WAS".split(" "));
const CITY_ALIASES={BRK:"BKN",NJN:"BKN",GS:"GSW",NO:"NOP",NY:"NYK",SA:"SAS",WSH:"WAS",PHO:"PHX",UTAH:"UTA"};
const NFL_CITY={ATL:"ATL",NE:"BOS",NYG:"NYK",NYJ:"NYK",CAR:"CHA",CHI:"CHI",CLE:"CLE",DAL:"DAL",DEN:"DEN",DET:"DET",HOU:"HOU",IND:"IND",LAC:"LAC",LAR:"LAL",MIA:"MIA",MIN:"MIN",NO:"NOP",NOP:"NOP",PHI:"PHI",ARI:"PHX",SF:"GSW",WAS:"WAS",WSH:"WAS"};
const COLLEGE_CITY={UCLA:"LAL",USC:"LAC",MIA:"MIA",GT:"ATL",BC:"BOS",ASU:"PHX",MINN:"MIN",HOU:"HOU",MEM:"MEM",TEM:"PHI",TEMPLE:"PHI",SMU:"DAL",RICE:"HOU",UTAH:"UTA",MD:"WAS",UNCC:"CHA",CHAR:"CHA",TULN:"NOP",TULANE:"NOP",UCF:"ORL"};
function cityAsset(t,league="nba"){let k=String(leagueCode(t,league)).toUpperCase();if(league==="nfl")k=NFL_CITY[k]||"";else if(league==="ncaaf")k=COLLEGE_CITY[k]||"";else k=CITY_ALIASES[k]||k;return CITY_TEAMS.has(k)?"city/"+k+".jpg":league==="nba"?"":"stadium/football.jpg";}
const LEAGUE_MARKS={nba:"https://a.espncdn.com/i/teamlogos/leagues/500/nba.png",nfl:"https://a.espncdn.com/i/teamlogos/leagues/500/nfl.png",ncaaf:"https://a.espncdn.com/i/espn/misc_logos/500/ncaa.png"};
function sport(ctx,txt,x,y,max,px,fill="#fff",opts={}){
 const {family="ThumbSport",italic=true,stretch=1.17,outline=0,align="center",fillRatio=0}=opts;
 ctx.save();ctx.translate(x,y);ctx.scale(stretch,1);
 ctx.font=(italic?"italic ":"")+"700 "+px+"px "+family+", Arial, sans-serif";
 while(ctx.measureText(txt).width*stretch>max&&px>18){px--;ctx.font=(italic?"italic ":"")+"700 "+px+"px "+family+", Arial, sans-serif"}
 if(fillRatio&&ctx.measureText(txt).width*stretch<max*fillRatio){const m=ctx.measureText(txt).width*stretch;ctx.scale(Math.min(1.35,max*fillRatio/Math.max(1,m)),1)}
 ctx.textAlign=align;ctx.textBaseline="alphabetic";ctx.lineJoin="round";
 if(outline){ctx.lineWidth=outline;ctx.strokeStyle="#07101ce0";ctx.strokeText(txt,0,0);}
 ctx.fillStyle=fill;ctx.fillText(txt,0,0);ctx.restore()
}
function cover(ctx,img,x,y,w,h){if(!img)return;const z=Math.max(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*z,ih=img.naturalHeight*z;ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);}
function poly(ctx,pts){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}
function neon(ctx,x1,y1,x2,y2,cl){ctx.save();ctx.strokeStyle=cl;ctx.shadowColor=cl;ctx.shadowBlur=19;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle="#fff9";ctx.lineWidth=1.4;ctx.stroke();ctx.restore();}
function logoMark(ctx,img,t,cx,cy,size,cl,league="nba"){
 const glow=ctx.createRadialGradient(cx,cy,30,cx,cy,size*.56);glow.addColorStop(0,"#ffffff46");glow.addColorStop(.65,"#ffffff11");glow.addColorStop(1,"#ffffff00");ctx.fillStyle=glow;ctx.fillRect(cx-size*.6,cy-size*.6,size*1.2,size*1.2);
 if(img){ctx.save();ctx.shadowColor="#000e";ctx.shadowBlur=26;ctx.shadowOffsetY=7;contain(ctx,img,cx-size/2,cy-size/2,size,size);ctx.restore();ctx.save();ctx.shadowColor="#ffffff9b";ctx.shadowBlur=9;contain(ctx,img,cx-size/2,cy-size/2,size,size);ctx.restore();}
 else{ctx.fillStyle=mix(cl,"#0d1828",.60);ctx.beginPath();ctx.arc(cx,cy,size*.40,0,Math.PI*2);ctx.fill();sport(ctx,leagueCode(t,league),cx,cy+42,size*.67,116,"#fff",{outline:5});}
}
export function renderThumbnail(canvas,model,assets){
 const ctx=canvas.getContext("2d"),{a,b,meta}=model,[ca,cb]=colorPair(a,b);
 canvas.width=W;canvas.height=H;ctx.fillStyle="#0b0e15";ctx.fillRect(0,0,W,H);
 const header=90,foot=660;
 function half(isRight,cl,img){
   const pts=isRight?[[737,header],[1280,header],[1280,H],[501,H]]:[[0,header],[737,header],[501,H],[0,H]];
   const x=isRight?610:0,w=isRight?670:750;
   ctx.save();poly(ctx,pts);ctx.clip();
   ctx.fillStyle=cl;ctx.fillRect(x,header,w,H-header);
   if(img){ctx.filter="saturate(1.18) brightness(1.12)";cover(ctx,img,x,header,w,H-header);ctx.filter="none";ctx.globalCompositeOperation="overlay";ctx.globalAlpha=.68;ctx.fillStyle=mix(cl,"#ffffff",.15);ctx.fillRect(x,header,w,H-header);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";}
   const col=ctx.createLinearGradient(isRight?1280:0,100,isRight?750:530,630);
   col.addColorStop(0,mix(cl,"#111725",.20)+"1b");col.addColorStop(.50,cl+"30");col.addColorStop(1,"#09121d65");
   ctx.fillStyle=col;ctx.fillRect(x,header,w,H-header);
   const shade=ctx.createLinearGradient(0,header,0,H);shade.addColorStop(0,"#07121c05");shade.addColorStop(.42,"#07121c05");shade.addColorStop(.68,"#07101f55");shade.addColorStop(1,"#030813e9");ctx.fillStyle=shade;ctx.fillRect(x,header,w,H-header);
   // Energetic but restrained diagonal accents, team-coloured.
   ctx.globalAlpha=.30;ctx.fillStyle=mix(cl,"#ffffff",.21);poly(ctx,isRight?[[1280,495],[1280,535],[1105,H],[1058,H]]:[[0,548],[0,590],[174,414],[125,414]]);ctx.fill();
   ctx.globalAlpha=.14;poly(ctx,isRight?[[1280,565],[1280,595],[1195,H],[1155,H]]:[[0,485],[0,512],[123,389],[91,389]]);ctx.fill();ctx.restore();
 }
 half(false,ca,assets.cityA);half(true,cb,assets.cityB);
 // Dark, angular central divider, edged by the two team colours.
 ctx.save();let g=ctx.createLinearGradient(535,90,730,700);g.addColorStop(0,"#070b13");g.addColorStop(.5,"#152432");g.addColorStop(1,"#05080e");poly(ctx,[[667,header],[790,header],[556,H],[433,H]]);ctx.fillStyle=g;ctx.fill();ctx.restore();
 neon(ctx,667,header,433,H,mix(ca,"#ffffff",.33));neon(ctx,790,header,556,H,mix(cb,"#ffffff",.33));
 // Two authentic, high-resolution team logos. No player images.
 logoMark(ctx,assets.la,a,294,290,403,ca,meta.league);logoMark(ctx,assets.lb,b,984,290,403,cb,meta.league);
 ctx.save();ctx.shadowColor="#000c";ctx.shadowBlur=14;rounded(ctx,567,129,146,146,20,"#f9fcfff5","#d9e5ed");ctx.restore();if(assets.leagueMark)contain(ctx,assets.leagueMark,580,142,120,120);else sport(ctx,meta.label||"NBA",640,215,132,35,"#17334e",{italic:false,stretch:1});
 sport(ctx,"VS",639,402,150,126,"#ffffff",{outline:9,stretch:1.05});
 // Full-width bold broadcast headline.
 ctx.fillStyle="#080b10";ctx.fillRect(0,0,W,header);ctx.fillStyle="#060a11";ctx.fillRect(0,header-7,W,7);
 const label=(meta.label||"NBA")+(meta.final?" FINAL SCORE":" LIVE SCOREBOARD");
 sport(ctx,label,meta.final?640:612,73,meta.final?1185:1125,87,"#ffffff",{outline:4,stretch:1.33,fillRatio:.97});
 if(!meta.final){ctx.fillStyle="#ff1740";ctx.beginPath();ctx.arc(1228,47,21,0,Math.PI*2);ctx.fill()}
 const headerGlow=ctx.createLinearGradient(0,0,W,0);headerGlow.addColorStop(0,ca);headerGlow.addColorStop(.5,"#ffffff");headerGlow.addColorStop(1,cb);ctx.fillStyle=headerGlow;ctx.fillRect(0,header, W,4);
 // Matchup names, readable at phone-thumbnail size.
 const grad=ctx.createLinearGradient(0,483,0,665);grad.addColorStop(0,"#080d1800");grad.addColorStop(.45,"#080d1840");grad.addColorStop(1,"#050a12b0");ctx.fillStyle=grad;ctx.fillRect(0,480,W,185);
 sport(ctx,city(a).toUpperCase(),294,516,510,45,"#fff",{family:"ThumbInter",italic:false,stretch:1.02,outline:4});
 sport(ctx,city(b).toUpperCase(),984,516,510,45,"#fff",{family:"ThumbInter",italic:false,stretch:1.02,outline:4});
 sport(ctx,short(a).toUpperCase(),294,626,548,143,"#fff",{outline:7,stretch:1.15,fillRatio:.94});
 sport(ctx,short(b).toUpperCase(),984,626,548,143,"#fff",{outline:7,stretch:1.15,fillRatio:.94});
 // Small branding footer, differentiated from the matchup and headline.
 ctx.save();ctx.fillStyle=ca;poly(ctx,[[76,682],[435,682],[429,688],[76,688]]);ctx.fill();ctx.fillStyle=cb;poly(ctx,[[845,682],[1204,682],[1204,688],[839,688]]);ctx.fill();ctx.restore();
 sport(ctx,"FLAGGED OUT",640,701,392,47,"#fff",{outline:4,stretch:1.05});
}
export function setupYoutube(getEvent,getAudioSettings=()=>({music:true,mv:15}),getLeague=()=>"nba"){
 const $=id=>document.getElementById(id),panel=$("youtube-panel"),can=$("ytcanvas"),gen=$("youtube-generate"),title=$("yt-title-field"),desc=$("yt-description"),tags=$("yt-tags"),dl=$("yt-download"),copyAll=$("yt-copy-all");
 let selected="",generated="",token=0,filename="nba-live-scoreboard.jpg",ready=false;
 function count(){ $("yt-title-count").textContent=title.value.length+"/100";$("yt-tags-count").textContent=tags.value.length+" characters" }
 title.addEventListener("input",count);
 async function copyText(text,el){try{await navigator.clipboard.writeText(text);$("yt-status").textContent="Copied to clipboard."}catch{if(el){el.focus();el.select()}$("yt-status").textContent=el?"Text selected — press Ctrl+C to copy.":"Copy failed; copy the individual fields."}}
 panel.querySelectorAll("[data-copy-field]").forEach(b=>b.addEventListener("click",()=>{const e=$(b.dataset.copyField);copyText(e.value,e)}));
 copyAll.onclick=()=>copyText("TITLE\n"+title.value+"\n\nDESCRIPTION\n"+desc.value+"\n\nTAGS\n"+tags.value);
 dl.onclick=()=>{if(!ready)return;can.toBlob(blob=>{if(!blob){$("yt-status").textContent="Thumbnail export failed. Try generating again.";return}const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);$("yt-status").textContent="Thumbnail ready: "+filename+" ("+Math.round(blob.size/1024)+" KB)."},"image/jpeg",.93)};
 async function generate(){
  const event=getEvent();if(!event){return}const league=leagueKey(getLeague()),serial=++token,comp=competition(event),[away,home]=ordered(comp);if(!away?.team||!home?.team)return;
  selected=league+":"+String(event.id);generated=selected;ready=false;gen.disabled=true;gen.innerHTML="Preparing YouTube pack…";panel.hidden=false;dl.disabled=true;copyAll.disabled=false;
  const ac=getAudioSettings();const meta=generateMetadata(event,{musicEnabled:ac.music&&Number(ac.mv)>0,league});title.value=meta.title;desc.value=meta.description;tags.value=meta.tags;count();$("yt-match").textContent=full(away.team)+" vs "+full(home.team)+" · "+meta.date;
  $("yt-status").textContent="Generating thumbnail with the selected matchup…";$("yt-assets-status").textContent="Loading team logos and city artwork";$("yt-canvas-loading").hidden=false;panel.scrollIntoView({behavior:"smooth",block:"start"});
  const [la,lb,cityA,cityB,leagueMark]=await Promise.all([image(leagueLogo(away.team,league)),image(leagueLogo(home.team,league)),image(cityAsset(away.team,league)),image(cityAsset(home.team,league)),image(LEAGUE_MARKS[league]),document.fonts.load('italic 700 92px ThumbSport').catch(()=>null),document.fonts.load('700 44px ThumbInter').catch(()=>null)]);if(serial!==token)return;
  try{renderThumbnail(can,{a:away.team,b:home.team,meta},{la,lb,cityA,cityB,leagueMark});can.toDataURL("image/jpeg",.85);ready=true;dl.disabled=false;filename="Flagged_Out_"+league.toUpperCase()+"_"+leagueCode(away.team,league)+"_vs_"+leagueCode(home.team,league)+"_"+new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(event.date))+".jpg";
   const n=[cityA,cityB].filter(Boolean).length,logos=[la,lb].filter(Boolean).length;$("yt-assets-status").textContent=logos+"/2 team logos · "+(leagueMark?"league logo":"league text")+" · "+n+"/2 backgrounds";$("yt-status").textContent=n===2&&logos===2&&leagueMark?"YouTube pack ready.":"YouTube pack ready · unavailable images use branded text or team-color graphics.";
  }catch(e){ready=false;$("yt-status").textContent="Thumbnail could not be rendered. Title, description and tags are ready."}
  finally{$("yt-canvas-loading").hidden=true;gen.disabled=false;gen.innerHTML='<span class="yt-icon">▶</span> Generate for YouTube'}
 }
 gen.addEventListener("click",generate);
 return {selectionChanged(id){id=String(id||"");if(id===selected)return;selected=id;if(generated&&id!==generated){token++;ready=false;panel.hidden=true;dl.disabled=true;copyAll.disabled=true;gen.innerHTML='<span class="yt-icon">▶</span> Generate for YouTube';generated=""}}};
}
