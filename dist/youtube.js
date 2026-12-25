import {displayText} from "./display-text.js?v=3.12";
import {competition,ordered,state,safeLogo,teamCode,color} from "./data.js";
import {leagueInfo,leagueKey,leagueLogo,leagueCode,loadLeagueSummary} from "./leagues.js";
import {createRandomRecipe,renderRandomThumbnail} from "./random-thumbnail.js";
import {eventVenue,getVenuePhotos,venueCredit,automaticVenueChoices} from "./venue-photos.js";

export const FIXED_TAGS=[
 "nba","nba live","nba live scoreboard","nba live score","nba live scores","nba scoreboard","nba play by play","nba live updates","nba scores today","nba today","nba basketball","nba schedule","nba gamecast","basketball live scores","basketball live","live sports scores","nba game updates","nba regular season","nba standings","flagged out"
].join(", ");

const W=1280,H=720;
export function thumbnailSize(resolution="720"){
 return String(resolution)==="1080"?{width:1920,height:1080,label:"1080p",scale:1.5}:{width:1280,height:720,label:"720p",scale:1};
}
export async function encodeThumbnailJpeg(canvas,maxBytes=2000000){
 let blob=null;
 for(const quality of [.93,.88,.82,.74,.65]){
  blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
  if(!blob)throw new Error("Thumbnail export failed");
  if(blob.size<=maxBytes)break;
 }
 return blob;
}
const code=t=>teamCode(t?.abbreviation);
const full=t=>displayText(t?.displayName||[t?.location,t?.name].filter(Boolean).join(" ")||code(t));
const short=t=>displayText(t?.name||t?.shortDisplayName||full(t).split(" ").at(-1));
const city=t=>displayText(t?.location||full(t).slice(0,Math.max(0,full(t).length-short(t).length)).trim());
const dateFormat=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",year:"numeric"});
const timeFormat=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"});
function dateInfo(event){const d=new Date(event.date||competition(event)?.date);return Number.isFinite(d.getTime())?{date:dateFormat.format(d),time:timeFormat.format(d)+" ET"}:{date:"NBA game day",time:"Time to be confirmed"}}
// Use a game-specific week from the provider, never the current calendar week.
export function nflGameContext(event,summary=null){
 const c=competition(event),sources=[event,c,event?.header,summary?.header,summary];
 let week=null,phase="";
 for(const source of sources){
  const rawWeek=source?.week?.number??source?.week;
  const n=Number(rawWeek);
  if(week===null&&rawWeek!=null&&Number.isInteger(n)&&n>=1&&n<=30)week=n;
  const season=source?.season,rawType=season?.type?.id??season?.type,slug=String(season?.slug??season?.type?.slug??"").toLowerCase();
  if(!phase){
   if(Number(rawType)===3||/post.?season|playoffs/.test(slug))phase="playoffs";
   else if(Number(rawType)===1||/pre.?season/.test(slug))phase="preseason";
   else if(Number(rawType)===2||/regular/.test(slug))phase="regular";
  }
 }
 return {week,phase};
}
function liveLeagueLabel(league,event,summary){
 if(league!=="nfl")return leagueInfo(league).label;
 const {week,phase}=nflGameContext(event,summary);
 if(phase==="playoffs")return "NFL Playoffs";
 if(phase==="preseason")return "NFL Preseason"+(week?" Week "+week:"");
 return "NFL"+(week?" Week "+week:"");
}
function liveTitle(a,b,league,event,summary){
 const suffix=" | "+liveLeagueLabel(league,event,summary)+" Live Scoreboard & Play-by-Play";
 const name=t=>t?.shortDisplayName||t?.location||short(t);
 const pairs=[[full(a),full(b)],[name(a),name(b)],[short(a),short(b)],[leagueCode(a,league),leagueCode(b,league)]];
 for(const [away,home] of pairs){const title=away+" vs "+home+suffix;if(title.length<=100)return title}
 // Preserve the coverage label even if the provider supplies unusually long team names.
 const max=100-suffix.length-4,left=Math.floor(max/2),right=max-left;
 return String(leagueCode(a,league)).slice(0,left)+" vs "+String(leagueCode(b,league)).slice(0,right)+suffix;
}
export function generateMetadata(event,{musicEnabled=true,league="nba",summary=null}={}){
 league=leagueKey(league);const label=leagueInfo(league).label,football=league!=="nba";
 const c=competition(event),[away,home]=ordered(c),a=away.team,b=home.team,final=state(c)==="post",d=dateInfo(event);
 let title=final?full(a)+" vs "+full(b)+" | "+label+" Final Score, Stats & Game Recap":liveTitle(a,b,league,event,summary);
 if(final&&title.length>100)title=full(a)+" vs "+full(b)+" | "+label+" Final Score & Recap";
 if(final&&title.length>100)title=leagueCode(a,league)+" vs "+leagueCode(b,league)+" | "+label+" Final Score & Recap";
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
function neon(ctx,x1,y1,x2,y2,cl){ctx.save();ctx.strokeStyle=cl;ctx.shadowColor=cl;ctx.shadowBlur=19*ctx.canvas.width/W;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle="#fff9";ctx.lineWidth=1.4;ctx.stroke();ctx.restore();}
function logoMark(ctx,img,t,cx,cy,size,cl,league="nba"){
 const glow=ctx.createRadialGradient(cx,cy,30,cx,cy,size*.56);glow.addColorStop(0,"#ffffff46");glow.addColorStop(.65,"#ffffff11");glow.addColorStop(1,"#ffffff00");ctx.fillStyle=glow;ctx.fillRect(cx-size*.6,cy-size*.6,size*1.2,size*1.2);
 if(img){ctx.save();ctx.shadowColor="#000e";ctx.shadowBlur=26*ctx.canvas.width/W;ctx.shadowOffsetY=7*ctx.canvas.width/W;contain(ctx,img,cx-size/2,cy-size/2,size,size);ctx.restore();ctx.save();ctx.shadowColor="#ffffff9b";ctx.shadowBlur=9*ctx.canvas.width/W;contain(ctx,img,cx-size/2,cy-size/2,size,size);ctx.restore();}
 else{ctx.fillStyle=mix(cl,"#0d1828",.60);ctx.beginPath();ctx.arc(cx,cy,size*.40,0,Math.PI*2);ctx.fill();sport(ctx,leagueCode(t,league),cx,cy+42,size*.67,116,"#fff",{outline:5});}
}
export function thumbnailStyle(value){return ["2","3"].includes(String(value))?String(value):"1"}
// An original, logo-first broadcast composition, separate from Classic.
export function renderCityClash(canvas,model,assets,resolution="720"){
 const ctx=canvas.getContext("2d"),{a,b,meta}=model,[ca,cb]=colorPair(a,b),size=thumbnailSize(resolution);
 canvas.width=size.width;canvas.height=size.height;ctx.setTransform(size.scale,0,0,size.scale,0,0);
 if(size.scale>1)ctx.imageSmoothingQuality="high";
 ctx.fillStyle="#0c1727";ctx.fillRect(0,0,W,H);
 // Venue panorama with a restrained pair of city-inspired side panels.
 if(assets.arena){ctx.save();ctx.filter="saturate(1.15) contrast(1.06)";cover(ctx,assets.arena,0,0,W,H);ctx.restore()}
 function side(isRight,color,im){
  ctx.save();
  const x=isRight?640:0;
  poly(ctx,isRight?[[690,0],[W,0],[W,H],[560,H]]:[[0,0],[690,0],[560,H],[0,H]]);ctx.clip();
  if(im&&im!==assets.arena){
   ctx.globalAlpha=assets.arena?(assets.realVenue ? .13 : .34):1;ctx.filter="saturate(1.16)";cover(ctx,im,x-35,0,710,H);ctx.filter="none";ctx.globalAlpha=1;
  }
  const tint=ctx.createLinearGradient(isRight?W:0,90,isRight?660:620,590);
  tint.addColorStop(0,mix(color,"#0b1220",.24)+(assets.realVenue?"78":"a8"));tint.addColorStop(.45,color+(assets.realVenue?"24":"40"));tint.addColorStop(1,"#0a10212b");
  ctx.fillStyle=tint;ctx.fillRect(0,0,W,H);
  const glow=ctx.createRadialGradient(isRight?975:305,365,40,isRight?975:305,365,345);
  glow.addColorStop(0,mix(color,"#ffffff",.20)+(assets.realVenue?"54":"a0"));glow.addColorStop(.62,color+(assets.realVenue?"14":"30"));glow.addColorStop(1,color+"00");
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);ctx.restore();
 }
 side(false,ca,assets.cityA);side(true,cb,assets.cityB);
 const vignette=ctx.createLinearGradient(0,0,0,H);
 vignette.addColorStop(0,"#060d1b9c");vignette.addColorStop(.17,"#0d152a00");vignette.addColorStop(.68,"#0a10201a");vignette.addColorStop(1,"#060b16ef");
 ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
 // Strong diagonal separation and team-colour frame, without covering the architecture.
 ctx.save();ctx.globalAlpha=.85;poly(ctx,[[670,110],[700,110],[602,568],[570,568]]);ctx.fillStyle="#071222";ctx.fill();ctx.restore();
 ctx.save();ctx.lineWidth=4;ctx.strokeStyle=mix(ca,"#ffffff",.38);ctx.beginPath();ctx.moveTo(665,108);ctx.lineTo(568,570);ctx.stroke();
 ctx.strokeStyle=mix(cb,"#ffffff",.38);ctx.beginPath();ctx.moveTo(704,108);ctx.lineTo(607,570);ctx.stroke();ctx.restore();
 // Legible logos, isolated from the background for phone thumbnails.
 function crest(im,t,cx,color){
  const g=ctx.createRadialGradient(cx,365,80,cx,365,265);
  g.addColorStop(0,assets.realVenue?"#0a152399":"#0a1523d9");g.addColorStop(.65,assets.realVenue?"#0a152348":"#0a15238c");g.addColorStop(1,"#0a152300");
  ctx.fillStyle=g;ctx.fillRect(cx-280,90,560,550);
  if(im){
   ctx.save();ctx.shadowColor="#080e1cf2";ctx.shadowBlur=28*size.scale;ctx.shadowOffsetY=8*size.scale;
   contain(ctx,im,cx-(assets.realVenue?205:245),assets.realVenue?208:120,assets.realVenue?410:490,assets.realVenue?410:490);ctx.restore();
   ctx.save();ctx.shadowColor="#ffffff9c";ctx.shadowBlur=9*size.scale;contain(ctx,im,cx-(assets.realVenue?205:245),assets.realVenue?208:120,assets.realVenue?410:490,assets.realVenue?410:490);ctx.restore();
  }else{
   ctx.fillStyle=mix(color,"#0b1528",.34);ctx.beginPath();ctx.arc(cx,363,172,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle=mix(color,"#ffffff",.65);ctx.lineWidth=5;ctx.stroke();
   sport(ctx,leagueCode(t,meta.league),cx,402,280,110,"#fff",{outline:6,stretch:1.03});
  }
 }
 crest(assets.la,a,302,ca);crest(assets.lb,b,978,cb);
 // A distinct diamond-shaped VS emblem and layered typography.
 ctx.save();ctx.shadowColor="#000b";ctx.shadowBlur=16*size.scale;poly(ctx,[[640,253],[729,363],[640,472],[551,363]]);ctx.fillStyle="#091321f2";ctx.fill();
 ctx.shadowBlur=0;ctx.strokeStyle="#f5f8ff";ctx.lineWidth=5;ctx.stroke();ctx.restore();
 sport(ctx,"VS",638,402,134,112,"#fff",{outline:5,stretch:1.15});
 // Small competition/status bar, rather than a full-width headline.
 rounded(ctx,24,19,meta.final?302:275,65,11,"#0b1525e8","#ffffff6e");
 ctx.fillStyle=meta.final?"#b7c5d5":"#ff304c";ctx.beginPath();ctx.arc(49,51,8,0,Math.PI*2);ctx.fill();
 sport(ctx,(meta.label||"NBA")+(meta.final?" FINAL SCORE":" LIVE"),meta.final?180:168,63,meta.final?250:225,36,"#fff",{italic:false,family:"ThumbInter",stretch:.98,outline:0});
 rounded(ctx,590,18,100,88,13,"#f7fbfff5","#ffffff84");
 if(assets.leagueMark)contain(ctx,assets.leagueMark,602,27,76,71);
 else sport(ctx,meta.label||"NBA",640,73,82,29,"#142d47",{italic:false,stretch:1});
 if(assets.realVenue&&meta.venueName){rounded(ctx,460,111,360,34,7,"#071322e8",null);sport(ctx,meta.venueName.toUpperCase(),640,135,338,22,"#fff",{italic:false,family:"ThumbInter",stretch:1,outline:0})}
 // Only compact team names; the crests and venue do the visual storytelling.
 const bar=ctx.createLinearGradient(0,589,0,720);
 bar.addColorStop(0,"#050b1600");bar.addColorStop(.36,"#050b16bb");bar.addColorStop(1,"#050b16f8");
 ctx.fillStyle=bar;ctx.fillRect(0,588,W,132);
 sport(ctx,short(a).toUpperCase(),302,681,495,77,"#f6f8ff",{outline:5,stretch:1.07});
 sport(ctx,short(b).toUpperCase(),978,681,495,77,"#f6f8ff",{outline:5,stretch:1.07});
 ctx.fillStyle=mix(ca,"#ffffff",.18);ctx.fillRect(0,712,640,8);
 ctx.fillStyle=mix(cb,"#ffffff",.18);ctx.fillRect(640,712,640,8);
}
export function renderThumbnail(canvas,model,assets,resolution="720",style="1",recipe=null){
 if(thumbnailStyle(style)==="3"){renderRandomThumbnail(canvas,model,assets,thumbnailSize(resolution),recipe,{colors:colorPair,city,short,code:leagueCode});return}
 if(thumbnailStyle(style)==="2"){renderCityClash(canvas,model,assets,resolution);return}
 const ctx=canvas.getContext("2d"),{a,b,meta}=model,[ca,cb]=colorPair(a,b);
 const size=thumbnailSize(resolution);canvas.width=size.width;canvas.height=size.height;ctx.setTransform(size.scale,0,0,size.scale,0,0);if(size.scale>1)ctx.imageSmoothingQuality="high";ctx.fillStyle="#0b0e15";ctx.fillRect(0,0,W,H);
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
 ctx.save();ctx.shadowColor="#000c";ctx.shadowBlur=14*ctx.canvas.width/W;rounded(ctx,567,129,146,146,20,"#f9fcfff5","#d9e5ed");ctx.restore();if(assets.leagueMark)contain(ctx,assets.leagueMark,580,142,120,120);else sport(ctx,meta.label||"NBA",640,215,132,35,"#17334e",{italic:false,stretch:1});
 sport(ctx,"VS",639,402,150,126,"#ffffff",{outline:9,stretch:1.05});
 // Full-width bold broadcast headline.
 ctx.fillStyle="#080b10";ctx.fillRect(0,0,W,header);ctx.fillStyle="#060a11";ctx.fillRect(0,header-7,W,7);
 const label=(meta.label||"NBA")+(meta.final?" FINAL SCORE":" LIVE");
 sport(ctx,label,meta.final?640:612,73,meta.final?1185:1125,87,"#ffffff",{outline:4,stretch:1.33,fillRatio:.97});
 if(!meta.final){ctx.fillStyle="#ff1740";ctx.beginPath();ctx.arc(1228,47,21,0,Math.PI*2);ctx.fill()}
 const headerGlow=ctx.createLinearGradient(0,0,W,0);headerGlow.addColorStop(0,ca);headerGlow.addColorStop(.5,"#ffffff");headerGlow.addColorStop(1,cb);ctx.fillStyle=headerGlow;ctx.fillRect(0,header, W,4);
 // Matchup names, readable at phone-thumbnail size.
 const grad=ctx.createLinearGradient(0,483,0,665);grad.addColorStop(0,"#080d1800");grad.addColorStop(.45,"#080d1840");grad.addColorStop(1,"#050a12b0");ctx.fillStyle=grad;ctx.fillRect(0,480,W,185);
 sport(ctx,city(a).toUpperCase(),294,516,510,45,"#fff",{family:"ThumbInter",italic:false,stretch:1.02,outline:4});
 sport(ctx,city(b).toUpperCase(),984,516,510,45,"#fff",{family:"ThumbInter",italic:false,stretch:1.02,outline:4});
 sport(ctx,short(a).toUpperCase(),294,626,548,143,"#fff",{outline:7,stretch:1.15,fillRatio:.94});
 sport(ctx,short(b).toUpperCase(),984,626,548,143,"#fff",{outline:7,stretch:1.15,fillRatio:.94});
 // Small team-color footer accents.
 ctx.save();ctx.fillStyle=ca;poly(ctx,[[76,682],[435,682],[429,688],[76,688]]);ctx.fill();ctx.fillStyle=cb;poly(ctx,[[845,682],[1204,682],[1204,688],[839,688]]);ctx.fill();ctx.restore();
}
export function setupYoutube(getEvent,getAudioSettings=()=>({music:true,mv:15}),getLeague=()=>"nba"){
 const $=id=>document.getElementById(id),panel=$("youtube-panel"),can=$("ytcanvas"),gen=$("youtube-generate"),title=$("yt-title-field"),desc=$("yt-description"),tags=$("yt-tags"),dl=$("yt-download"),copyAll=$("yt-copy-all");
 const resolution=$("yt-resolution"),resolutionLabel=$("yt-resolution-label"),styleControl=$("yt-style"),previewStyle=$("yt-preview-style");
 const shuffle=$("yt-shuffle");
 const venueControls=$("yt-venue-controls"),venueSelect=$("yt-venue-photo"),venueSA=$("yt-venue-sharealike"),venueStatus=$("yt-venue-status"),venueName=$("yt-venue-name"),venueCreditBox=$("yt-venue-credit");
 let selected="",generated="",token=0,filename="nba-live-scoreboard.jpg",ready=false,cachedRender=null,exporting=false,venueState=null,appliedCredit="";
 try{venueSA.checked=localStorage.getItem("cf-venue-sharealike")==="yes"}catch{}
 const style2=()=>thumbnailStyle(styleControl.value)==="2";
 const venueBusy=()=>style2()&&!!venueState?.busy;
 function updateDownload(){dl.disabled=!ready||exporting||venueBusy();shuffle.disabled=!ready||exporting}
 function syncVenueCredit(){
  const photo=style2()&&venueState?.current?venueState.current:null;
  if(appliedCredit&&desc.value.includes(appliedCredit))desc.value=desc.value.replace(appliedCredit,"");
  appliedCredit=photo?venueCredit(photo,venueState.venue):"";
  if(appliedCredit&&!desc.value.includes(appliedCredit))desc.value+=appliedCredit;
  venueCreditBox.hidden=!photo;
  if(photo){
   $("yt-venue-credit-text").textContent=photo.author+" · "+photo.license+(photo.shareAlike?" · Share-alike: adapted photo background must retain its license.":"");
   $("yt-venue-source").href=photo.source;$("yt-venue-license").hidden=!photo.licenseUrl;
   if(photo.licenseUrl)$("yt-venue-license").href=photo.licenseUrl;
  }
 }
 function updateVenueOptions(){
  const state=venueState;
  venueSelect.textContent="";
  venueSelect.add(new Option("Auto · actual venue if available","auto"));
  venueSelect.add(new Option("Illustrative arena","illustration"));
  for(const [i,p] of (state?.photos||[]).entries()){
   const label=p.name.length>44?p.name.slice(0,43)+"…":p.name;
   venueSelect.add(new Option("Photo "+(i+1)+" · "+p.license+" · "+label,String(i)));
  }
  venueSelect.value=state?.choice||"auto";
  venueSelect.disabled=exporting||!!state?.busy;
  venueSA.disabled=exporting||!!state?.busy;
 }
 function updateVenueVisibility(){
  venueControls.hidden=!style2();shuffle.hidden=thumbnailStyle(styleControl.value)!=="3";
  if(venueState)venueName.textContent=displayText(venueState.venue?.name)||"Venue not supplied";
  syncVenueCredit();updateDownload();
 }
 async function applyVenueChoice(choice){
  const v=venueState;if(!v||!cachedRender)return;
  const serial=++v.revision,base=cachedRender;
  v.choice=choice;v.busy=true;v.current=null;base.assets.arena=base.assets.illustrativeArena;base.assets.realVenue=false;base.model.meta.venueName="";
  syncVenueCredit();updateVenueOptions();updateDownload();
  try{
   if(choice==="illustration"){
    venueStatus.textContent="Illustrative background selected, not the actual match venue.";
   }else{
    const candidates=choice==="auto"?automaticVenueChoices(v.photos,v.gameId,venueSA.checked):[v.photos[Number(choice)]].filter(Boolean);
    if(candidates.length===0){
     venueStatus.textContent=v.photos.length?"Photos found with share-alike licenses. Choose a photo or enable share-alike to use it automatically. Illustrative fallback shown.":"No eligible venue photo was found. Illustrative background shown.";
    }else{
     venueStatus.textContent="Loading photograph of "+displayText(v.venue.name)+"…";
     let loaded=null;
     for(const photo of candidates){
      const im=await image(photo.url,6500);
      if(v!==venueState||serial!==v.revision||base!==cachedRender)return;
      if(im){loaded={photo,im};break}
     }
     if(loaded){
      const {photo,im}=loaded;v.current=photo;base.assets.arena=im;base.assets.realVenue=true;base.model.meta.venueName=displayText(v.venue.name);
      venueStatus.textContent="Actual venue photo · "+displayText(v.venue.name)+" · "+photo.license+". Credit added to description.";
     }else venueStatus.textContent="Venue photo could not be loaded or exported. Illustrative background shown.";
    }
   }
   if(v!==venueState||serial!==v.revision||base!==cachedRender)return;
   if(style2()){try{renderSelected()}catch{v.current=null;base.assets.arena=base.assets.illustrativeArena;base.assets.realVenue=false;base.model.meta.venueName="";venueStatus.textContent="Photo could not be exported. Illustrative background shown.";renderSelected()}}
   syncVenueCredit();
  }finally{
   if(v===venueState&&serial===v.revision){v.busy=false;updateVenueOptions();updateDownload()}
  }
 }
 async function ensureVenuePhotos(){
  const v=venueState;if(!style2()||!v||!cachedRender||v.started)return;
  v.started=true;v.busy=true;updateVenueOptions();updateDownload();
  try{
   if(!v.venue){
    venueStatus.textContent="Checking the match venue…";
    let summary=null;try{summary=await loadLeagueSummary(v.gameId,v.league)}catch{}
    if(v!==venueState)return;
    v.venue=eventVenue(null,summary);venueName.textContent=displayText(v.venue?.name)||"Venue not supplied";
    if(!v.venue){v.busy=false;venueStatus.textContent="No match venue supplied. Illustrative background shown.";updateVenueOptions();updateDownload();return;}
   }
   venueStatus.textContent="Finding reusable photos of "+displayText(v.venue.name)+"…";
   const photos=await getVenuePhotos(v.venue);
   if(v!==venueState)return;
   v.photos=photos;v.busy=false;
   await applyVenueChoice("auto");
  }catch{
   if(v!==venueState)return;
   v.busy=false;v.started=false;venueStatus.textContent="Venue photo service unavailable. Illustrative background shown. Regenerate to retry.";
   updateVenueOptions();updateDownload();
  }
 }
 venueSelect.onchange=()=>{void applyVenueChoice(venueSelect.value)};
 venueSA.onchange=()=>{
  try{localStorage.setItem("cf-venue-sharealike",venueSA.checked?"yes":"no")}catch{}
  if(venueState?.started)void applyVenueChoice("auto");
 };
 try{if(localStorage.getItem("cf-thumbnail-quality")==="1080")resolution.value="1080";styleControl.value=thumbnailStyle(localStorage.getItem("cf-thumbnail-style"))}catch{}
 previewStyle.value=styleControl.value;shuffle.hidden=thumbnailStyle(styleControl.value)!=="3";
 function showResolution(){const size=thumbnailSize(resolution.value);resolutionLabel.textContent=size.width+" × "+size.height+" · JPG · "+(thumbnailStyle(styleControl.value)==="3"?"Random":"Style "+thumbnailStyle(styleControl.value));return size}
 showResolution();
 function renderSelected(){if(!cachedRender)return;ready=false;dl.disabled=shuffle.disabled=true;if(thumbnailStyle(styleControl.value)==="3"&&!cachedRender.recipe)cachedRender.recipe=createRandomRecipe();renderThumbnail(can,cachedRender.model,cachedRender.assets,resolution.value,styleControl.value,cachedRender.recipe);can.toDataURL("image/jpeg",.85);ready=true;updateDownload()}
 resolution.onchange=()=>{
  const size=showResolution();
  try{localStorage.setItem("cf-thumbnail-quality",String(size.height))}catch{}
  if(!cachedRender)return;
  try{renderSelected();$("yt-status").textContent="Thumbnail ready in "+size.label+" ("+size.width+" × "+size.height+")."}
  catch{$("yt-status").textContent="Thumbnail render failed. Try generating again."}
 };
 function changeStyle(value){
  const style=thumbnailStyle(value);styleControl.value=previewStyle.value=style;showResolution();
  try{localStorage.setItem("cf-thumbnail-style",style)}catch{}
  updateVenueVisibility();
  if(!cachedRender)return;
  try{renderSelected();$("yt-status").textContent="Style "+style+" thumbnail ready."}
  catch{$("yt-status").textContent="Thumbnail render failed. Try generating again."}
  if(style2())void ensureVenuePhotos();
 }
 styleControl.onchange=()=>changeStyle(styleControl.value);
 previewStyle.onchange=()=>changeStyle(previewStyle.value);
 shuffle.onclick=()=>{if(!cachedRender||!ready||exporting)return;cachedRender.recipe=createRandomRecipe();try{renderSelected();$("yt-status").textContent="New random thumbnail ready."}catch{$("yt-status").textContent="Thumbnail render failed. Try generating again."}};
 function count(){ $("yt-title-count").textContent=title.value.length+"/100";$("yt-tags-count").textContent=tags.value.length+" characters" }
 title.addEventListener("input",count);
 async function copyText(text,el){try{await navigator.clipboard.writeText(text);$("yt-status").textContent="Copied to clipboard."}catch{if(el){el.focus();el.select()}$("yt-status").textContent=el?"Text selected — press Ctrl+C to copy.":"Copy failed; copy the individual fields."}}
 panel.querySelectorAll("[data-copy-field]").forEach(b=>b.addEventListener("click",()=>{const e=$(b.dataset.copyField);copyText(e.value,e)}));
 copyAll.onclick=()=>copyText("TITLE\n"+title.value+"\n\nDESCRIPTION\n"+desc.value+"\n\nTAGS\n"+tags.value);
 dl.onclick=async()=>{
  if(!ready||exporting||venueBusy())return;
  const serial=token,size=thumbnailSize(resolution.value),randomSuffix=thumbnailStyle(styleControl.value)==="3"&&cachedRender?.recipe?"_"+Object.values(cachedRender.recipe).map(x=>String(x+1).padStart(2,"0")).join(""):"",name=filename.replace(/\.jpg$/i,"") + "_style" + thumbnailStyle(styleControl.value) + randomSuffix + "_" + size.label + ".jpg";
  exporting=true;dl.disabled=shuffle.disabled=true;resolution.disabled=styleControl.disabled=previewStyle.disabled=venueSelect.disabled=venueSA.disabled=true;
  $("yt-status").textContent="Exporting "+size.label+" thumbnail…";
  try{
   const blob=await encodeThumbnailJpeg(can);
   if(serial!==token||!ready)return;
   const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
   $("yt-status").textContent="Thumbnail ready: "+name+" ("+size.width+" × "+size.height+", "+Math.round(blob.size/1024)+" KB).";
  }catch{if(serial===token)$("yt-status").textContent="Thumbnail export failed. Try again."}
  finally{exporting=false;resolution.disabled=styleControl.disabled=previewStyle.disabled=false;updateVenueOptions();updateDownload()}
 };
 async function generate(){
  const event=getEvent();if(!event){return}const league=leagueKey(getLeague()),serial=++token,comp=competition(event),[away,home]=ordered(comp);if(!away?.team||!home?.team)return;
  selected=league+":"+String(event.id);generated=selected;ready=false;cachedRender=null;venueState=null;appliedCredit="";gen.disabled=true;shuffle.disabled=true;gen.innerHTML="Preparing YouTube pack…";panel.hidden=false;dl.disabled=true;copyAll.disabled=false;
  let summary=null;
  const nfl=league==="nfl"?nflGameContext(event):null;
  if(nfl&&state(comp)!=="post"&&nfl.phase!=="playoffs"&&(!nfl.week||!nfl.phase)){
   // Some scoreboards omit the week; the game summary may provide it.
   title.value=desc.value=tags.value="";count();copyAll.disabled=true;
   $("yt-match").textContent=full(away.team)+" vs "+full(home.team);
   $("yt-status").textContent="Checking NFL game week…";$("yt-assets-status").textContent="Waiting for game details";$("yt-canvas-loading").hidden=false;
   panel.scrollIntoView({behavior:"smooth",block:"start"});
   try{summary=await loadLeagueSummary(event.id,league)}catch{}
   if(serial!==token)return;
   copyAll.disabled=false;
  }
  const ac=getAudioSettings();const meta=generateMetadata(event,{musicEnabled:ac.music&&Number(ac.mv)>0,league,summary});title.value=meta.title;desc.value=meta.description;tags.value=meta.tags;count();venueState={venue:eventVenue(event,summary),gameId:event.id,league,photos:[],choice:"auto",current:null,started:false,busy:false,revision:0};venueStatus.textContent="Venue photo lookup will start when Style 2 is ready.";updateVenueVisibility();updateVenueOptions();$("yt-match").textContent=full(away.team)+" vs "+full(home.team)+" · "+meta.date;
  $("yt-status").textContent="Generating thumbnail with the selected matchup…";$("yt-assets-status").textContent="Loading team logos and city artwork";$("yt-canvas-loading").hidden=false;panel.scrollIntoView({behavior:"smooth",block:"start"});
  const [la,lb,cityA,cityB,leagueMark,arena]=await Promise.all([image(leagueLogo(away.team,league)),image(leagueLogo(home.team,league)),image(cityAsset(away.team,league)),image(cityAsset(home.team,league)),image(LEAGUE_MARKS[league]),image(league==="nba"?"stadium/basketball-clash.jpg":"stadium/football.jpg"),document.fonts.load('italic 700 92px ThumbSport').catch(()=>null),document.fonts.load('700 44px ThumbInter').catch(()=>null)]);if(serial!==token)return;
  try{cachedRender={model:{a:away.team,b:home.team,meta},assets:{la,lb,cityA,cityB,leagueMark,arena,illustrativeArena:arena,realVenue:false}};renderSelected();filename="Flagged_Out_"+league.toUpperCase()+"_"+leagueCode(away.team,league)+"_vs_"+leagueCode(home.team,league)+"_"+new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(event.date))+".jpg";
   const n=[cityA,cityB].filter(Boolean).length,logos=[la,lb].filter(Boolean).length;$("yt-assets-status").textContent=logos+"/2 team logos · "+(leagueMark?"league logo":"league text")+" · "+n+"/2 backgrounds";$("yt-status").textContent=n===2&&logos===2&&leagueMark?"YouTube pack ready.":"YouTube pack ready · unavailable images use branded text or team-color graphics.";
  }catch(e){ready=false;$("yt-status").textContent="Thumbnail could not be rendered. Title, description and tags are ready."}
  finally{$("yt-canvas-loading").hidden=true;gen.disabled=false;gen.innerHTML='<span class="yt-icon">▶</span> Generate for YouTube'}
  if(style2())void ensureVenuePhotos();
 }
 gen.addEventListener("click",generate);
 return {selectionChanged(id){id=String(id||"");if(id===selected)return;selected=id;if(generated&&id!==generated){token++;ready=false;cachedRender=null;venueState=null;appliedCredit="";shuffle.disabled=true;panel.hidden=true;dl.disabled=true;copyAll.disabled=true;gen.innerHTML='<span class="yt-icon">▶</span> Generate for YouTube';generated=""}}};
}
