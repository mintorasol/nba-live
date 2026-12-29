import {displayText} from "./display-text.js?v=3.12";
import {competition,ordered,state,safeLogo,teamCode,color} from "./data.js";
import {leagueInfo,isBasketball,leagueKey,leagueLogo,leagueCode,loadLeagueSummary} from "./leagues.js?v=3.27";
import {createRandomRecipe,renderRandomThumbnail} from "./random-thumbnail.js";
import {eventVenue,getVenuePhotos,venueCredit,automaticVenueChoices,collegeThumbnailChoices} from "./venue-photos.js?v=3.27";
import {wnbaVenueProfile} from "./wnba-venues.js";
import {collegeVenueProfile,COLLEGE_ILLUSTRATION} from "./college-venues.js";
import {HOME_VENUES,homeVenueForEvent} from "./venue-home.js?v=3.27";

// YouTube's tag budget includes commas and implicit quotes around multiword tags.
export const TAG_LIMIT=500;
export function tagCost(value){
 const parts=String(value).split(",").map(x=>x.trim()).filter(Boolean);
 return parts.reduce((n,x)=>n+Array.from(x).length+(/\s/.test(x)?2:0),0)+Math.max(0,parts.length-1);
}
function uniqueTags(items){
 const seen=new Set();
 return items.map(x=>displayText(x).replace(/[,<>]/g," ").replace(/\s+/g," ").trim()).filter(x=>{
  const key=x.toLowerCase();if(!key||key==="—"||seen.has(key))return false;seen.add(key);return true;
 });
}
function boundedTags(items){
 const result=[];for(const tag of uniqueTags(items)){
  const next=[...result,tag].join(", ");
  if(next.length<=TAG_LIMIT&&tagCost(next)<=TAG_LIMIT)result.push(tag);
 }return result.join(", ");
}
function matchTags(a,b,league,event,summary,final){
 const an=full(a),bn=full(b),as=short(a),bs=short(b),label=leagueInfo(league).label,topic=league==="ncaaf"?"college football":league==="ncaam"?"college basketball":label;
 const matchup=an+" vs "+bn,shortMatch=as+" vs "+bs,kind=final?"final score":"live score";
 const week=league==="nfl"?nflGameContext(event,summary):null;
 return boundedTags([
  matchup,an,bn,shortMatch,shortMatch+" "+kind,
  an+(final?" score":" live"),bn+(final?" score":" live"),
  leagueCode(a,league)+" vs "+leagueCode(b,league),topic+" "+kind,
  topic+(final?" game recap":" live scoreboard"),topic+" play by play",
  ...(week?.week&&week.phase!=="playoffs"?["NFL Week "+week.week]:[]),
  as+(final?" game recap":" live score"),bs+(final?" game recap":" live score"),
  topic+" scores",topic+" stats", "Flagged Out",label,
  ...(final?[topic+" results"]: [topic+" live updates",isBasketball(league)?"basketball live scores":"football live scores"]),
  ...(league==="ncaaf"?["NCAAF scores","CFB "+kind,"college football stats"]:[]),
  ...(final?["game recap","team stats","player stats"]:["live scoreboard","live score updates","game updates","player stats","team stats"])
 ]);
}
function matchupHashtags(a,b,league){
 const tag=n=>"#"+String(n).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
 let x=tag(short(a)),y=tag(short(b));if(x===y)y=tag(full(b));
 return [x,y,tag(league)].join(" ");
}
// An editable matchup keyword line, not the full Studio tags list.
function descriptionTopics(a,b,league,final){
 const label=leagueInfo(league).label,topic=league==="ncaaf"?"college football":league==="ncaam"?"college basketball":label;
 return uniqueTags([label,full(a),full(b),short(a),short(b),full(a)+" vs "+full(b),short(a)+" vs "+short(b),topic+(final?" final score":" live scoreboard"),topic+" play by play",topic+" game stats",topic+(final?" game recap":" score updates"),short(a)+(final?" final score":" live score"),short(b)+(final?" final score":" live score"),leagueCode(a,league)+" vs "+leagueCode(b,league),topic+" player stats",topic+" team stats"]).join(", ");
}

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
function dateInfo(event){const d=new Date(event.date||competition(event)?.date);return Number.isFinite(d.getTime())?{date:dateFormat.format(d),time:timeFormat.format(d)+" ET"}:{date:"Game day",time:"Time to be confirmed"}}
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
 const suffix=" | "+liveLeagueLabel(league,event,summary)+" Live Scoreboard & play_by_play";
 const name=t=>displayText(t?.shortDisplayName||t?.location||short(t));
 const pairs=[[full(a),full(b)],[name(a),name(b)],[short(a),short(b)],[leagueCode(a,league),leagueCode(b,league)]];
 for(const [away,home] of pairs){const title=away+" vs "+home+suffix;if(title.length<=100)return title}
 // Preserve the coverage label even if the provider supplies unusually long team names.
 const max=100-suffix.length-4,left=Math.floor(max/2),right=max-left;
 return String(leagueCode(a,league)).slice(0,left)+" vs "+String(leagueCode(b,league)).slice(0,right)+suffix;
}
export function generateMetadata(event,{musicEnabled=true,league="nba",summary=null}={}){
 league=leagueKey(league);const label=leagueInfo(league).label,football=!isBasketball(league);
 const c=competition(event),[away,home]=ordered(c),a=away.team,b=home.team,final=state(c)==="post",d=dateInfo(event);
 let title=final?full(a)+" vs "+full(b)+" | "+label+" Final Score, Stats & Game Recap":liveTitle(a,b,league,event,summary);
 if(final&&title.length>100)title=full(a)+" vs "+full(b)+" | "+label+" Final Score & Recap";
 if(final&&title.length>100)title=leagueCode(a,league)+" vs "+leagueCode(b,league)+" | "+label+" Final Score & Recap";
 const description=[
  short(a)+" vs "+short(b)+" — "+label+(final?" game recap":" live scoreboard"),
  "",
  final
   ?"Review how the "+short(a)+" and "+short(b)+" matchup finished, with the final score, game statistics and key plays."
   :"Follow the "+short(a)+" and "+short(b)+" matchup with live score updates, play-by-play events and player statistics as the game unfolds.",
  "",
  "📅 Match date: "+d.date,
  "⏰ Scheduled "+(football?"kickoff: ":"tip-off: ")+d.time,
  "",
  "What to follow in this matchup:",
  "• "+(final?"Final score and "+(league==="ncaam"?"half-by-half":"quarter-by-quarter")+" results":"Live scoreboard and "+(league==="ncaam"?"half-by-half":"quarter-by-quarter")+" scores"),
  football?"• Passing, rushing, receiving, touchdowns and player stats":"• Player points, assists, rebounds, steals and blocks",
  football?"• Play-by-play updates, scoring drives and field position when available":"• Play-by-play updates and shot locations when available",
  "• Team statistics, matchup insights and game coverage",
  "",
  (final?"Compare ":"Keep track of ")+full(a)+" and "+full(b)+" through their team statistics, "+(football?"offensive production and important drives.":"shooting efficiency and contributions from key players."),
  "",
  "Subscribe to Flagged Out for "+label+" game updates and more "+(football?"football":"basketball")+" coverage.",
  "",
  "Independent scoreboard coverage. This "+(final?"video":"stream")+" does not show live "+label+" game footage or broadcast audio, and is not affiliated with the competition. Data updates are subject to provider availability and delay. Team graphics and player photos belong to their respective rights holders.",
  "",
  ...(musicEnabled?["Music: Yo Picasso — Verified Picasso (YouTube Audio Library).",""]:[]),
  "Tags: "+descriptionTopics(a,b,league,final),
  "",
  matchupHashtags(a,b,league)
 ].join("\n");
 const tags=matchTags(a,b,league,event,summary,final);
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
function cityAsset(t,league="nba"){let k=String(leagueCode(t,league)).toUpperCase();if(league==="wnba")k=({GS:"GSW",GSV:"GSW",NY:"BKN",NYL:"BKN",LA:"LAL",LAS:"LAL",WSH:"WAS",PHO:"PHX",TO:"TOR",PDX:"POR"}[k]||k);else if(league==="nfl")k=NFL_CITY[k]||"";else if(league==="ncaaf"||league==="ncaam")k=COLLEGE_CITY[k]||"";else k=CITY_ALIASES[k]||k;return CITY_TEAMS.has(k)?"city/"+k+".jpg":league==="nba"?"":isBasketball(league)?"stadium/basketball-clash.jpg":"stadium/football.jpg";}
const LEAGUE_MARKS={wnba:"https://a.espncdn.com/i/teamlogos/leagues/500/wnba.png",nba:"https://a.espncdn.com/i/teamlogos/leagues/500/nba.png",nfl:"https://a.espncdn.com/i/teamlogos/leagues/500/nfl.png",ncaam:"https://a.espncdn.com/i/espn/misc_logos/500/ncaa.png",ncaaf:"https://a.espncdn.com/i/espn/misc_logos/500/ncaa.png"};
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
export function thumbnailStyle(value){return ["2","3","4"].includes(String(value))?String(value):"1"}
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
// Original cinematic artwork based on credited archival venue references.
export const CINEMATIC_VENUES=Object.freeze([
 {
  "aliases": [
   "State Farm Arena"
  ],
  "file": "stadium/signage-statefarm.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "TD Garden",
   "TD Banknorth Garden"
  ],
  "file": "stadium/signage-tdgarden.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Barclays Center"
  ],
  "file": "stadium/signage-barclays.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Spectrum Center"
  ],
  "file": "stadium/signage-spectrum.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "United Center"
  ],
  "file": "stadium/signage-united.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Rocket Arena",
   "Rocket Mortgage FieldHouse",
   "Quicken Loans Arena",
   "Gund Arena"
  ],
  "file": "stadium/signage-rocket.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "American Airlines Center"
  ],
  "file": "stadium/signage-americanairlines.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Ball Arena"
  ],
  "file": "stadium/signage-ball.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Little Caesars Arena"
  ],
  "file": "stadium/signage-littlecaesars.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Chase Center"
  ],
  "file": "stadium/signage-chase.webp",
  "cropSky": 0,
  "author": "Dale Cruse",
  "source": "https://commons.wikimedia.org/wiki/File:Chase_Center_(51655522350).jpg",
  "license": "CC BY 2.0",
  "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
 },
 {
  "aliases": [
   "Toyota Center"
  ],
  "file": "stadium/signage-toyota.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Gainbridge Fieldhouse",
   "Bankers Life Fieldhouse",
   "Conseco Fieldhouse"
  ],
  "file": "stadium/signage-gainbridge.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Intuit Dome"
  ],
  "file": "stadium/signage-intuit.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Crypto.com Arena",
   "Crypto Arena",
   "Staples Center"
  ],
  "file": "stadium/signage-crypto.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "FedExForum",
   "FedEx Forum"
  ],
  "file": "stadium/signage-fedex.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kaseya Center",
   "FTX Arena",
   "Miami-Dade Arena",
   "AmericanAirlines Arena"
  ],
  "file": "stadium/signage-kaseya.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Fiserv Forum"
  ],
  "file": "stadium/signage-fiserv.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Target Center"
  ],
  "file": "stadium/signage-target.webp",
  "cropSky": 0.06,
  "author": "Jeramey Jannene",
  "source": "https://commons.wikimedia.org/wiki/File:Target_Center_2013.jpg",
  "license": "CC BY 2.0",
  "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
 },
 {
  "aliases": [
   "Smoothie King Center"
  ],
  "file": "stadium/signage-smoothieking.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Madison Square Garden"
  ],
  "file": "stadium/signage-msg.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Paycom Center"
  ],
  "file": "stadium/signage-paycom.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kia Center",
   "Amway Center"
  ],
  "file": "stadium/signage-kia.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Xfinity Mobile Arena",
   "Wells Fargo Center",
   "Xfinity Arena"
  ],
  "file": "stadium/signage-xfinity.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Mortgage Matchup Center",
   "Footprint Center",
   "PHX Arena",
   "Talking Stick Resort Arena"
  ],
  "file": "stadium/signage-mortgage.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Moda Center"
  ],
  "file": "stadium/signage-moda.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Golden 1 Center"
  ],
  "file": "stadium/signage-golden1.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Frost Bank Center",
   "AT&T Center",
   "SBC Center"
  ],
  "file": "stadium/signage-frostbank.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Scotiabank Arena"
  ],
  "file": "stadium/signage-scotiabank.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Delta Center",
   "Vivint Arena",
   "Vivint Smart Home Arena"
  ],
  "file": "stadium/signage-delta.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Capital One Arena"
  ],
  "file": "stadium/signage-capitalone.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Acrisure Stadium",
   "Heinz Field"
  ],
  "file": "stadium/signage-nfl-acrisure-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Allegiant Stadium"
  ],
  "file": "stadium/signage-nfl-allegiant-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Arrowhead Stadium",
   "GEHA Field at Arrowhead Stadium"
  ],
  "file": "stadium/signage-nfl-arrowhead-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "AT&T Stadium",
   "Cowboys Stadium"
  ],
  "file": "stadium/signage-nfl-at-t-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Bank of America Stadium"
  ],
  "file": "stadium/signage-nfl-bank-of-america-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Caesars Superdome",
   "Mercedes-Benz Superdome",
   "Superdome"
  ],
  "file": "stadium/signage-nfl-caesars-superdome.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Empower Field at Mile High",
   "Mile High Stadium",
   "Empower Field"
  ],
  "file": "stadium/signage-nfl-empower-field-at-mile-high.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "EverBank Stadium",
   "TIAA Bank Field",
   "EverBank Field"
  ],
  "file": "stadium/signage-nfl-everbank-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Ford Field"
  ],
  "file": "stadium/signage-nfl-ford-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Gillette Stadium"
  ],
  "file": "stadium/signage-nfl-gillette-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Hard Rock Stadium",
   "Sun Life Stadium",
   "Dolphin Stadium"
  ],
  "file": "stadium/signage-nfl-hard-rock-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Highmark Stadium"
  ],
  "file": "stadium/signage-nfl-highmark-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Huntington Bank Field",
   "Cleveland Browns Stadium",
   "FirstEnergy Stadium"
  ],
  "file": "stadium/signage-nfl-huntington-bank-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Lambeau Field"
  ],
  "file": "stadium/signage-lambeau.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Levi's Stadium"
  ],
  "file": "stadium/signage-nfl-levi-s-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Lincoln Financial Field"
  ],
  "file": "stadium/signage-nfl-lincoln-financial-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Lucas Oil Stadium"
  ],
  "file": "stadium/signage-nfl-lucas-oil-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Lumen Field"
  ],
  "file": "stadium/signage-nfl-lumen-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "M&T Bank Stadium"
  ],
  "file": "stadium/signage-nfl-m-t-bank-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Mercedes-Benz Stadium"
  ],
  "file": "stadium/signage-nfl-mercedes-benz-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "MetLife Stadium"
  ],
  "file": "stadium/signage-nfl-metlife-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Nissan Stadium"
  ],
  "file": "stadium/signage-nfl-nissan-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Northwest Stadium",
   "FedExField"
  ],
  "file": "stadium/signage-nfl-northwest-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Paycor Stadium"
  ],
  "file": "stadium/signage-nfl-paycor-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Raymond James Stadium"
  ],
  "file": "stadium/signage-nfl-raymond-james-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "NRG Stadium",
   "Reliant Stadium"
  ],
  "file": "stadium/signage-nfl-nrg-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "SoFi Stadium"
  ],
  "file": "stadium/signage-sofi.webp",
  "cropSky": 0.15,
  "author": "Thank You (21 Millions+) views",
  "source": "https://commons.wikimedia.org/wiki/File:SoFi_Stadium.jpg",
  "license": "CC BY 2.0",
  "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
 },
 {
  "aliases": [
   "Soldier Field"
  ],
  "file": "stadium/signage-nfl-soldier-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "State Farm Stadium",
   "University of Phoenix Stadium"
  ],
  "file": "stadium/signage-nfl-state-farm-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "U.S. Bank Stadium"
  ],
  "file": "stadium/signage-nfl-u-s-bank-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Acrisure Bounce House",
   "FBC Mortgage Stadium",
   "Bounce House",
   "Spectrum Stadium",
   "UCF Stadium"
  ],
  "file": "stadium/signage-fbs-acrisure-bounce-house.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Aggie Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-aggie-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Alamodome"
  ],
  "file": "stadium/signage-fbs-alamodome.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Husky Stadium"
  ],
  "file": "stadium/signage-fbs-husky-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Albertsons Stadium"
  ],
  "file": "stadium/signage-fbs-albertsons-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Allegacy Federal Credit Union Stadium",
   "Truist Field",
   "BB&T Field"
  ],
  "file": "stadium/signage-fbs-allegacy-federal-credit-union-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Allen E. Paulson Stadium",
   "Paulson Stadium"
  ],
  "file": "stadium/signage-fbs-allen-e-paulson-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Alumni Stadium"
  ],
  "file": "stadium/signage-fbs-alumni-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Amon G. Carter Stadium"
  ],
  "file": "stadium/signage-fbs-amon-g-carter-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Arthur L. Williams Stadium",
   "Williams Stadium"
  ],
  "file": "stadium/signage-fbs-arthur-l-williams-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Autzen Stadium"
  ],
  "file": "stadium/signage-fbs-autzen-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Dowdy–Ficklen Stadium"
  ],
  "file": "stadium/signage-fbs-dowdy-ficklen-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Beaver Stadium"
  ],
  "file": "stadium/signage-fbs-beaver-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Yulman Stadium"
  ],
  "file": "stadium/signage-fbs-yulman-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Bill Snyder Family Football Stadium"
  ],
  "file": "stadium/signage-fbs-bill-snyder-family-football-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Michie Stadium"
  ],
  "file": "stadium/signage-fbs-michie-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Doak Campbell Stadium"
  ],
  "file": "stadium/signage-fbs-doak-campbell-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Bobby Dodd Stadium"
  ],
  "file": "stadium/signage-fbs-bobby-dodd-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Boone Pickens Stadium"
  ],
  "file": "stadium/signage-fbs-boone-pickens-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Bridgeforth Stadium"
  ],
  "file": "stadium/signage-fbs-bridgeforth-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Huskie Stadium"
  ],
  "file": "stadium/signage-fbs-huskie-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Wallace Wade Stadium"
  ],
  "file": "stadium/signage-fbs-wallace-wade-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Brooks Stadium"
  ],
  "file": "stadium/signage-fbs-brooks-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "AmFirst Stadium",
   "Burgess-Snow Field at JSU Stadium",
   "JSU Stadium"
  ],
  "file": "stadium/signage-fbs-amfirst-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Our Lady of Lourdes Stadium",
   "Cajun Field"
  ],
  "file": "stadium/signage-fbs-our-lady-of-lourdes-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "California Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-california-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Camp Randall Stadium"
  ],
  "file": "stadium/signage-fbs-camp-randall-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Scott Stadium"
  ],
  "file": "stadium/signage-fbs-scott-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Renasant Stadium",
   "M. M. Roberts Stadium"
  ],
  "file": "stadium/signage-fbs-renasant-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Casino Del Sol Stadium",
   "Arizona Stadium"
  ],
  "file": "stadium/signage-fbs-casino-del-sol-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "CEFCU Stadium"
  ],
  "file": "stadium/signage-fbs-cefcu-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Centennial Bank Stadium"
  ],
  "file": "stadium/signage-fbs-centennial-bank-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Center Parc Stadium"
  ],
  "file": "stadium/signage-fbs-center-parc-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Clarence T. C. Ching Athletics Complex"
  ],
  "file": "stadium/signage-fbs-clarence-t-c-ching-athletics-complex.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Darrell K Royal–Texas Memorial Stadium",
   "DKR-Texas Memorial Stadium",
   "Darrell K Royal Texas Memorial Stadium",
   "DKR Texas Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-darrell-k-royal-texas-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "DATCU Stadium",
   "Apogee Stadium"
  ],
  "file": "stadium/signage-fbs-datcu-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "David Booth Kansas Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-david-booth-kansas-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Davis Wade Stadium"
  ],
  "file": "stadium/signage-fbs-davis-wade-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Delaware Stadium"
  ],
  "file": "stadium/signage-fbs-delaware-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Dix Stadium"
  ],
  "file": "stadium/signage-fbs-dix-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Donald W. Reynolds Razorback Stadium, Frank Broyles Field",
   "Donald W. Reynolds Razorback Stadium",
   "Razorback Stadium"
  ],
  "file": "stadium/signage-fbs-donald-w-reynolds-razorback-stadium-frank-broyles-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Doyt L. Perry Stadium"
  ],
  "file": "stadium/signage-fbs-doyt-l-perry-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Elliott T. Bowers Stadium",
   "Bowers Stadium"
  ],
  "file": "stadium/signage-fbs-elliott-t-bowers-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Falcon Stadium"
  ],
  "file": "stadium/signage-fbs-falcon-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Fargodome"
  ],
  "file": "stadium/signage-fbs-fargodome.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Faurot Field",
   "Faurot Field at Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-faurot-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Fifth Third Stadium"
  ],
  "file": "stadium/signage-fbs-fifth-third-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "FirstBank Stadium",
   "Vanderbilt Stadium"
  ],
  "file": "stadium/signage-fbs-firstbank-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Folsom Field"
  ],
  "file": "stadium/signage-fbs-folsom-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-memorial-stadium-clemson.webp",
  "cropSky": 0,
  "city": "Clemson",
  "state": "SC"
 },
 {
  "aliases": [
   "Mountain America Stadium",
   "Sun Devil Stadium"
  ],
  "file": "stadium/signage-fbs-mountain-america-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Fred C. Yager Stadium",
   "Yager Stadium"
  ],
  "file": "stadium/signage-fbs-fred-c-yager-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Galaxy Stadium",
   "Jones AT&T Stadium",
   "Jones Stadium"
  ],
  "file": "stadium/signage-fbs-galaxy-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Gaylord Family Oklahoma Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-gaylord-family-oklahoma-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Gerald J. Ford Stadium"
  ],
  "file": "stadium/signage-fbs-gerald-j-ford-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Gies Memorial Stadium",
   "Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-gies-memorial-stadium.webp",
  "cropSky": 0,
  "city": "Champaign",
  "state": "IL"
 },
 {
  "aliases": [
   "Glass Bowl"
  ],
  "file": "stadium/signage-fbs-glass-bowl.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Hancock Whitney Stadium"
  ],
  "file": "stadium/signage-fbs-hancock-whitney-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Hornet Stadium"
  ],
  "file": "stadium/signage-fbs-hornet-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Houchens Industries–L. T. Smith Stadium",
   "Houchens-Smith Stadium",
   "L. T. Smith Stadium"
  ],
  "file": "stadium/signage-fbs-houchens-industries-l-t-smith-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Flagler Credit Union Stadium",
   "FAU Stadium"
  ],
  "file": "stadium/signage-fbs-flagler-credit-union-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Huntington Bank Stadium"
  ],
  "file": "stadium/signage-fbs-huntington-bank-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "InfoCision Stadium–Summa Field",
   "InfoCision Stadium",
   "Summa Field"
  ],
  "file": "stadium/signage-fbs-infocision-stadium-summa-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "JMA Wireless Dome",
   "Carrier Dome",
   "JMA Dome"
  ],
  "file": "stadium/signage-fbs-jma-wireless-dome.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Jack Trice Stadium"
  ],
  "file": "stadium/signage-fbs-jack-trice-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "UFCU Stadium",
   "Bobcat Stadium"
  ],
  "file": "stadium/signage-fbs-ufcu-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Joan C. Edwards Stadium",
   "Joan C Edwards Stadium"
  ],
  "file": "stadium/signage-fbs-joan-c-edwards-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Joe Aillet Stadium"
  ],
  "file": "stadium/signage-fbs-joe-aillet-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "TDECU Stadium"
  ],
  "file": "stadium/signage-fbs-tdecu-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Johnny \"Red\" Floyd Stadium",
   "Floyd Stadium"
  ],
  "file": "stadium/signage-fbs-johnny-red-floyd-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "War Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-war-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kelly/Shorts Stadium"
  ],
  "file": "stadium/signage-fbs-kelly-shorts-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kenan Stadium"
  ],
  "file": "stadium/signage-fbs-kenan-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kidd Brewer Stadium"
  ],
  "file": "stadium/signage-fbs-kidd-brewer-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kinnick Stadium"
  ],
  "file": "stadium/signage-fbs-kinnick-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "S.B. Ballard Stadium",
   "S. B. Ballard Stadium at Foreman Field",
   "Foreman Field"
  ],
  "file": "stadium/signage-fbs-s-b-ballard-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kroger Field",
   "Commonwealth Stadium"
  ],
  "file": "stadium/signage-fbs-kroger-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Kyle Field"
  ],
  "file": "stadium/signage-fbs-kyle-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "L&N Federal Credit Union Stadium",
   "Cardinal Stadium",
   "Papa John’s Cardinal Stadium"
  ],
  "file": "stadium/signage-fbs-l-n-federal-credit-union-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Lane Stadium/Worsham Field",
   "Lane Stadium",
   "Worsham Field"
  ],
  "file": "stadium/signage-fbs-lane-stadium-worsham-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "LaVell Edwards Stadium"
  ],
  "file": "stadium/signage-fbs-lavell-edwards-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Los Angeles Memorial Coliseum"
  ],
  "file": "stadium/signage-fbs-los-angeles-memorial-coliseum.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Mackay Stadium"
  ],
  "file": "stadium/signage-fbs-mackay-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "FMOL Health/St. Francis Stadium",
   "Malone Stadium"
  ],
  "file": "stadium/signage-fbs-fmol-health-st-francis-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Martin Stadium"
  ],
  "file": "stadium/signage-fbs-martin-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Jerry Richardson Stadium",
   "McColl-Richardson Field"
  ],
  "file": "stadium/signage-fbs-jerry-richardson-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "McLane Stadium"
  ],
  "file": "stadium/signage-fbs-mclane-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-memorial-stadium-bloomington.webp",
  "cropSky": 0,
  "city": "Bloomington",
  "state": "IN"
 },
 {
  "aliases": [
   "Memorial Stadium, Tom Osborne Field",
   "Memorial Stadium",
   "Tom Osborne Field"
  ],
  "file": "stadium/signage-fbs-memorial-stadium-tom-osborne-field.webp",
  "cropSky": 0,
  "city": "Lincoln",
  "state": "NE"
 },
 {
  "aliases": [
   "Maverik Stadium"
  ],
  "file": "stadium/signage-fbs-maverik-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Michigan Stadium"
  ],
  "file": "stadium/signage-michigan.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Milan Puskar Stadium"
  ],
  "file": "stadium/signage-fbs-milan-puskar-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Navy–Marine Corps Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-navy-marine-corps-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Neyland Stadium"
  ],
  "file": "stadium/signage-fbs-neyland-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Nippert Stadium"
  ],
  "file": "stadium/signage-fbs-nippert-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Notre Dame Stadium"
  ],
  "file": "stadium/signage-fbs-notre-dame-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Ohio Stadium"
  ],
  "file": "stadium/signage-fbs-ohio-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Jordan–Hare Stadium"
  ],
  "file": "stadium/signage-fbs-jordan-hare-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Peden Stadium"
  ],
  "file": "stadium/signage-fbs-peden-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Pitbull Stadium",
   "FIU Stadium"
  ],
  "file": "stadium/signage-fbs-pitbull-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Pratt & Whitney Stadium at Rentschler Field",
   "Rentschler Field",
   "Pratt & Whitney Stadium"
  ],
  "file": "stadium/signage-fbs-pratt-whitney-stadium-at-rentschler-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Protective Stadium"
  ],
  "file": "stadium/signage-fbs-protective-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Reser Stadium"
  ],
  "file": "stadium/signage-fbs-reser-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "First Community Stadium",
   "Rice Stadium"
  ],
  "file": "stadium/signage-fbs-first-community-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Rice–Eccles Stadium"
  ],
  "file": "stadium/signage-fbs-rice-eccles-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Robert W. Plaster Stadium"
  ],
  "file": "stadium/signage-fbs-robert-w-plaster-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Rose Bowl Stadium",
   "Rose Bowl"
  ],
  "file": "stadium/signage-fbs-rose-bowl-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Ross–Ade Stadium"
  ],
  "file": "stadium/signage-fbs-ross-ade-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Ryan Field"
  ],
  "file": "stadium/signage-fbs-ryan-field.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Rynearson Stadium",
   "Rynearson Stadium at Crosby Field"
  ],
  "file": "stadium/signage-fbs-rynearson-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Bryant–Denny Stadium"
  ],
  "file": "stadium/signage-fbs-bryant-denny-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Sanford Stadium"
  ],
  "file": "stadium/signage-fbs-sanford-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Scheumann Stadium"
  ],
  "file": "stadium/signage-fbs-scheumann-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "SECU Stadium",
   "Maryland Stadium",
   "Capital One Field at Maryland Stadium",
   "Byrd Stadium"
  ],
  "file": "stadium/signage-fbs-secu-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "SHI Stadium",
   "High Point Solutions Stadium",
   "Rutgers Stadium"
  ],
  "file": "stadium/signage-fbs-shi-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Simmons Bank Liberty Stadium",
   "Liberty Bowl Memorial Stadium",
   "Liberty Bowl"
  ],
  "file": "stadium/signage-fbs-simmons-bank-liberty-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Skelly Field at H. A. Chapman Stadium",
   "H. A. Chapman Stadium",
   "Skelly Field"
  ],
  "file": "stadium/signage-fbs-skelly-field-at-h-a-chapman-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Snapdragon Stadium"
  ],
  "file": "stadium/signage-fbs-snapdragon-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Canvas Stadium"
  ],
  "file": "stadium/signage-fbs-canvas-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Spartan Stadium"
  ],
  "file": "stadium/signage-fbs-spartan-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Stanford Stadium"
  ],
  "file": "stadium/signage-fbs-stanford-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Ben Hill Griffin Stadium"
  ],
  "file": "stadium/signage-fbs-ben-hill-griffin-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Sun Bowl Stadium"
  ],
  "file": "stadium/signage-fbs-sun-bowl-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Tiger Stadium"
  ],
  "file": "stadium/signage-fbs-tiger-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Broadview Stadium",
   "UB Stadium"
  ],
  "file": "stadium/signage-fbs-broadview-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "University Stadium"
  ],
  "file": "stadium/signage-fbs-university-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Valley Children's Stadium",
   "Bulldog Stadium"
  ],
  "file": "stadium/signage-fbs-valley-children-s-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Vaught–Hemingway Stadium"
  ],
  "file": "stadium/signage-fbs-vaught-hemingway-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Veterans Memorial Stadium"
  ],
  "file": "stadium/signage-fbs-veterans-memorial-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Waldo Stadium"
  ],
  "file": "stadium/signage-fbs-waldo-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Warren McGuirk Alumni Stadium",
   "McGuirk Alumni Stadium"
  ],
  "file": "stadium/signage-fbs-warren-mcguirk-alumni-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Carter–Finley Stadium"
  ],
  "file": "stadium/signage-fbs-carter-finley-stadium.webp",
  "cropSky": 0
 },
 {
  "aliases": [
   "Williams–Brice Stadium"
  ],
  "file": "stadium/signage-fbs-williams-brice-stadium.webp",
  "cropSky": 0
 }
]);

const normalizedVenueName=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
export function cinematicVenue(venue){
 if(venue?.homeFallback&&venue.file)return CINEMATIC_VENUES.find(p=>p.file===venue.file)||null;
 const name=normalizedVenueName(venue?.name||venue);
 if(!name)return null;
 const city=normalizedVenueName(venue?.city),region=normalizedVenueName(venue?.state);
 const found=CINEMATIC_VENUES.filter(p=>p.aliases.some(n=>normalizedVenueName(n)===name));
 if(found.length===1&&(!found[0].city||normalizedVenueName(found[0].aliases[0])!=="memorialstadium"&&name!=="memorialstadium"))return found[0];
 if(city){const cityMatches=found.filter(p=>normalizedVenueName(p.city)===city);if(cityMatches.length===1)return cityMatches[0]}
 if(found.length)return null;
 // Providers sometimes append a location, e.g. Toyota Center (Houston).
 // Only strip/recognize a suffix that equals the supplied or catalogued city;
 // never match an arbitrary arena name by substring.
 const qualified=CINEMATIC_VENUES.filter(p=>{
  const rows=HOME_VENUES.filter(x=>"stadium/signage-"+x.slug+".webp"===p.file);
  const cities=rows.map(x=>normalizedVenueName(x.city)).filter(Boolean);
  return p.aliases.some(alias=>cities.some(c=>{
   const base=normalizedVenueName(alias);
   return name===base+c||[region,...rows.filter(x=>normalizedVenueName(x.city)===c).map(x=>normalizedVenueName(x.state))].filter(Boolean).some(r=>name===base+c+r);
  }));
 });
 return qualified.length===1?qualified[0]:null;
}

// Arena Glow: two large, unmodified team crests with silhouette lighting and a
// stadium backdrop. The original image is never recoloured or stretched.
// Measure only visible alpha, not the padding inside the downloaded crest.
function crestBounds(im){
 let sx=0,sy=0,sw=im?.naturalWidth||1,sh=im?.naturalHeight||1;
 if(im)try{
  const probe=document.createElement("canvas");probe.width=sw;probe.height=sh;
  const pc=probe.getContext("2d",{willReadFrequently:true});pc.drawImage(im,0,0);
  const data=pc.getImageData(0,0,sw,sh).data;let l=sw,r=-1,u=sh,d=-1;
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){if(data[(y*sw+x)*4+3]>24){l=Math.min(l,x);r=Math.max(r,x);u=Math.min(u,y);d=Math.max(d,y)}}
  if(r>=l&&d>=u){sx=l;sy=u;sw=r-l+1;sh=d-u+1}
 }catch{}
 return {sx,sy,sw,sh};
}
export function createArenaGlowRecipe(random=Math.random){
 return {leftSize:random(),rightSize:random(),logoY:random(),vsY:random(),vsSize:random(),sky:random(),edge:random(),vsForm:random(),badge:random()};
}
export function arenaGlowLayout(ba,bb,recipe=createArenaGlowRecipe()){
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),unit=k=>clamp(Number.isFinite(recipe[k])?recipe[k]:.5,0,1);
 const size=(bound,key)=>{
  const r=Math.max(.001,bound.sw)/Math.max(.001,bound.sh),n=unit(key);
  // Wide crests get additional horizontal room; tall crests get extra height.
  // Subtle +/- 3% sizing, never stretch or distort a crest.
  const capW=(r>1.28?470:420)*(.96+.08*n),capH=(r<.8?400:374)*(.96+.08*n);
  return {w:Math.min(capW,capH*r),h:Math.min(capH,capW/r)};
 };
 const left=size(ba,"leftSize"),right=size(bb,"rightSize");
 left.x=297;right.x=983;
 // Both crests share exactly the same horizontal centreline, even at different sizes.
 const row=[440,465,485][Math.min(2,Math.floor(3*unit("logoY")))],half=Math.max(left.h,right.h)/2;
 left.y=right.y=clamp(row,170+half,689-half);
 const l=left.x+left.w/2,r=right.x-right.w/2;
 // VS remains on the canvas' exact horizontal centre; its width fits the
 // smaller of the two available half-gaps, even for unlike crest shapes.
 const x=W/2,clearance=Math.min(x-l,r-x);
 const width=Math.max(96,Math.min(228,2*clearance-24,148+80*unit("vsSize")));
 // VS picks its own independent vertical tier, unrelated to the crest row.
 const y=[420,446,465,484,508][Math.min(4,Math.floor(5*unit("vsY")))];
 return {left,right,vs:{x,y,width},sky:Math.min(11,Math.floor(12*unit("sky")))};
}
function glowCrest(ctx,im,t,box,bound,cl,accent,league,scale){
 const {x:cx,y:cy,w,h}=box;
 if(!im){logoMark(ctx,null,t,cx,cy,Math.min(w,h),cl,league);return}
 const {sx,sy,sw,sh}=bound,x=cx-w/2,y=cy-h/2;
 // Each silhouette is tinted independently; the artwork is never filtered.
 const makeMask=fill=>{
  const m=document.createElement("canvas");m.width=Math.ceil(w*scale);m.height=Math.ceil(h*scale);
  const mc=m.getContext("2d");mc.drawImage(im,sx,sy,sw,sh,0,0,m.width,m.height);
  mc.globalCompositeOperation="source-in";mc.fillStyle=fill;mc.fillRect(0,0,m.width,m.height);return m
 };
 const tint=makeMask(cl),hot=makeMask(mix(cl,"#ffffff",.48)),white=makeMask("#fff");
 const ring=(mask,r,n=24)=>{for(let k=0;k<n;k++){const angle=k*2*Math.PI/n;ctx.drawImage(mask,x+Math.cos(angle)*r,y+Math.sin(angle)*r,w,h)}};
 // A focused neon tube follows the alpha boundary, not a large diffuse circle.
 ctx.save();ctx.shadowColor="#000e";ctx.shadowBlur=18*scale;ctx.shadowOffsetY=9*scale;ctx.drawImage(tint,x,y,w,h);ctx.restore();
 ctx.save();ctx.shadowColor=cl;ctx.shadowBlur=23*scale;ctx.globalAlpha=.67;ctx.drawImage(tint,x,y,w,h);ctx.restore();
 ctx.save();ctx.shadowColor=cl;ctx.shadowBlur=7*scale;ring(tint,4,16);ctx.restore();
 ring(tint,5.5);ring(hot,3.2);ring(white,1.6);
 ctx.drawImage(im,sx,sy,sw,sh,x,y,w,h);
}
// Saturated stage-light palettes, keeping club colours but avoiding muddy dark
// navy, black or burgundy lighting. The approved Celtics/Lakers concept uses
// green and violet respectively, with gold highlights on the Lakers side.
export function arenaGlowPalette(t,league,fallback){
 const code=leagueCode(t,league),raw=color(t,fallback),alternative=/^[0-9a-f]{6}$/i.test(t?.alternateColor||"")?"#"+t.alternateColor:null;
 const vivid=hex=>{
  const v=rgb(hex),max=Math.max(...v),min=Math.min(...v),diff=max-min;
  if(diff<20)return max<95?"#b9c9eb":mix(hex,"#ffffff",.22);
  return "#"+v.map(n=>Math.round(22+226*(n-min)/diff).toString(16).padStart(2,"0")).join("");
 };
 if(league==="nba"&&code==="LAL")return ["#a62cff","#ffc52e"];
 if(league==="nba"&&code==="BOS")return ["#00ef76","#93ffbc"];
 if(league==="nba"&&code==="WAS")return ["#257dff","#ff254e"];
 if(league==="nba"&&code==="POR")return ["#ff2344","#ffb4ac"];
 const primary=vivid(fallback||raw);
 return [primary,alternative?vivid(alternative):mix(primary,"#ffffff",.52)];
}
export function arenaMatchPalette(a,b,league){
 const [ba,bb]=colorPair(a,b),pa=arenaGlowPalette(a,league,ba),pb=arenaGlowPalette(b,league,bb);
 const distance=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]));
 // Prefer a genuine secondary club colour when both clubs have nearly identical lights.
 if(distance(pa[0],pb[0])<115){
  if(distance(pa[0],pb[1])>130)[pb[0],pb[1]]=[pb[1],pb[0]];
  else if(distance(pa[1],pb[0])>130)[pa[0],pa[1]]=[pa[1],pa[0]];
 }
 return [pa,pb];
}
function arenaEdgeAccents(ctx,ca,aa,cb,ab,scale,recipe){
 const seed=Math.floor((recipe.sky+.13)*100000)+(Math.floor((recipe.edge??.5)*50000)||0);
 let n=seed>>>0;const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
 const mode=Math.min(19,Math.floor((recipe.edge??.5)*20)),slope=.72+(mode%5)*.13;
 for(const [side,cl,accent] of [[0,ca,aa],[1,cb,ab]]){
  ctx.save();if(side){ctx.translate(W,0);ctx.scale(-1,1)}
  // Original offset ribbons, concentrated on the perimeter below the roofline.
  for(let band=0;band<3;band++){
   const top=225+band*126+(mode%4)*12,reach=180+band*35+(mode%3)*18;
   const tone=band===1?accent:cl;
   for(let i=0;i<48;i++){
    const y=top+(rand()-.5)*68,x=-25-rand()*44,len=reach*(.42+rand()*.64);
    const endX=x+len,endY=y+len*slope,th=1+rand()*7;
    const g=ctx.createLinearGradient(x,y,endX,endY);
    g.addColorStop(0,tone+"b0");g.addColorStop(.48,tone+"a0");g.addColorStop(1,tone+"00");
    ctx.fillStyle=g;ctx.globalAlpha=.55+rand()*.4;
    poly(ctx,[[x,y-th],[x+6,y+th],[endX,endY],[endX-22,endY-th*.3]]);ctx.fill();
   }
   if((mode+band)%3!==1){
    const top2=top+20;const g=ctx.createLinearGradient(0,top2,reach,top2+reach*slope);g.addColorStop(0,tone);g.addColorStop(.65,mix(tone,"#ffffff",.67));g.addColorStop(1,tone+"00");ctx.globalAlpha=.8;ctx.strokeStyle=g;ctx.lineWidth=2;ctx.shadowColor=tone;ctx.shadowBlur=9*scale;ctx.beginPath();ctx.moveTo(0,top2);ctx.lineTo(reach,top2+reach*slope);ctx.stroke();ctx.shadowBlur=0;
   }
  }ctx.restore();
 }
}
// Relight the photographic backdrop in two colours, preserving the highlights,
// façade detail, sky texture and natural pavement reflections. This is an
// illustrative lighting treatment, not a claim that the actual venue is lit so.
function relightArena(ctx,ca,cb,aa,ab,realVenue,skyStyle=0){
 const cw=ctx.canvas.width,ch=ctx.canvas.height;
 let frame;try{frame=ctx.getImageData(0,0,cw,ch)}catch{return}
 if(!frame?.data)return;
 const d=frame.data,A=rgb(ca),B=rgb(cb),AA=rgb(aa),AB=rgb(ab);
 // Distinct twilight colour grades, still anchored to the two team palettes.
 const moods=["#ff8b55","#9357ef","#ff578f","#35b9d5","#e4ad5a","#516de2","#ed7a9d","#3f71a8","#e5bc84","#835bca","#a9c4ed","#f8a973"];
 const mood=moods[skyStyle]||moods[0],SA=rgb(mix(ca,mood,.46)),SB=rgb(mix(cb,mood,.46));
 const clamp=x=>Math.max(0,Math.min(1,x));
 const gauss=(x,c,w)=>Math.exp(-Math.pow((x-c)/w,2));
 const cols=Array.from({length:cw},(_,i)=>{
  const x=i/cw,la=gauss(x,.19,.27),rb=gauss(x,.81,.27),edgeA=gauss(x,.02,.09),edgeB=gauss(x,.98,.10);
  const stripe=.64+.20*Math.sin(x*176)+.09*Math.sin(x*407+1)+.07*Math.sin(x*733);
  const skyT=clamp((x-.12)/.76);return {la,rb,edgeA,edgeB,stripe,skyT};
 });
 for(let y=0;y<ch;y++){
  const v=y/ch,roof=gauss(v,.24,.065);
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
  const sky=1-smooth((v-.08)/.20),ground=smooth((v-.61)/.17),wall=1-sky-ground;
  const vertical=sky*(.50+.48*clamp(v/.20))+ground*1.12+wall*(1.05+roof*.15);
  for(let x=0;x<cw;x++){
   const {la,rb,edgeA,edgeB,stripe,skyT}=cols[x],i=(y*cw+x)*4;
   const a=la*(1-.64*rb),b=rb*(1-.64*la),strength=clamp((a+b)*vertical*(realVenue?.20:.29));
   if(strength<.015)continue;
   const emA=edgeA*.68,emB=edgeB*.78,den=a+b+emA+emB||1;
   const lum=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;
   const brightness=ground*(Math.pow(lum,.47)*1.20+.055)*stripe+sky*(Math.pow(lum,.62)*.89+.055)+wall*(Math.pow(lum,.49)*1.05+.09+roof*.10);
   const blend=clamp(strength*(ground*.66+sky*.42+wall*.60));
   for(let k=0;k<3;k++){
    const hue=(A[k]*a+B[k]*b+AA[k]*emA+AB[k]*emB)/den;
    const lit=Math.min(255,hue*brightness+255*Math.pow(lum,4)*.26);
    const graded=d[i+k]*(1-blend)+lit*blend;
    const skyHue=SA[k]*(1-skyT)+SB[k]*skyT;
    const skyLit=Math.min(255,skyHue*(.11+Math.pow(lum,.54)*1.08)+255*Math.pow(lum,2.7)*.28);
    d[i+k]=Math.round(graded*(1-sky*.16)+skyLit*sky*.16);
   }
  }
 }
 ctx.putImageData(frame,0,0);
}
export function renderArenaGlow(canvas,model,assets,resolution="720",recipe=createArenaGlowRecipe()){
 const ctx=canvas.getContext("2d",{willReadFrequently:true}),{a,b,meta}=model,size=thumbnailSize(resolution);
 const [[ca,aa],[cb,ab]]=arenaMatchPalette(a,b,meta.league);
 const ba=crestBounds(assets.la),bb=crestBounds(assets.lb),layout=arenaGlowLayout(ba,bb,recipe);
 canvas.width=size.width;canvas.height=size.height;ctx.setTransform(size.scale,0,0,size.scale,0,0);ctx.imageSmoothingQuality="high";
 ctx.fillStyle="#091626";ctx.fillRect(0,0,W,H);
 const arena=(assets.realVenue||assets.cinematic)?assets.arena:(assets.glowArena||assets.arena);
 if(arena){ctx.save();ctx.filter="saturate(1.10) contrast(1.07) brightness(1.04)";if(assets.cinematic||(!assets.realVenue&&assets.glowArena)){
  // Reframe by reducing empty sky, not by zooming or cropping the sides of the building.
  // The lower plaza receives the extra height; preserve the architecture's aspect ratio.
  const iw=arena.naturalWidth,ih=arena.naturalHeight,cut=ih*Math.max(0,Math.min(.18,assets.cropSky??.095)),split=ih*.70,ratio=W/iw,dy=(split-cut)*ratio;
  ctx.drawImage(arena,0,cut,iw,split-cut,0,0,W,dy);
  ctx.drawImage(arena,0,split,iw,ih-split,0,dy,W,H-dy);
 }else cover(ctx,arena,0,0,W,H);ctx.restore();relightArena(ctx,ca,cb,aa,ab,assets.realVenue,layout.sky)}
 // Preserve architectural detail while adding coloured light to the left and right.
 const shade=ctx.createLinearGradient(0,0,0,H);
 shade.addColorStop(0,"#04091210");shade.addColorStop(.39,"#030b1419");shade.addColorStop(.72,"#050b1300");shade.addColorStop(1,"#03081727");ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
 for(const [cx,cy,cl,accent] of [[layout.left.x,layout.left.y,ca,aa],[layout.right.x,layout.right.y,cb,ab]]){
  ctx.save();ctx.globalCompositeOperation="screen";
  const wash=ctx.createRadialGradient(cx,cy,30,cx,cy,465);
  wash.addColorStop(0,cl+"12");wash.addColorStop(.49,cl+"08");wash.addColorStop(1,cl+"00");ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
  // Light spilling across plaza foreground: subdued when real photo is used.
  ctx.save();ctx.translate(cx,635);ctx.scale(1,.48);
  const pool=ctx.createRadialGradient(0,0,5,0,0,285);pool.addColorStop(0,cl+(assets.realVenue?"12":"28"));pool.addColorStop(.46,accent+"16");pool.addColorStop(1,cl+"00");ctx.fillStyle=pool;ctx.fillRect(-285,-285,570,570);ctx.restore();
  ctx.restore();
 }
 // Irregular vertical light streaks across existing wet pavement, respecting the horizon.
 if(!assets.realVenue&&!assets.cinematic&&!assets.glowArena){
  ctx.save();ctx.globalCompositeOperation="screen";
  for(const [cx,cl,accent] of [[layout.left.x,ca,aa],[layout.right.x,cb,ab]]){
   for(let j=0;j<7;j++){
    const x=cx+(j-5.5)*28+Math.sin(j*8.71)*12,w=3+9*(.5+.5*Math.sin(j*2.73)),h=75+128*(.5+.5*Math.cos(j*3.11)),y=H-h;
    const g=ctx.createLinearGradient(0,y,0,H);g.addColorStop(0,cl+"00");g.addColorStop(.38,(j%3===0?accent:cl)+"27");g.addColorStop(.86,cl+"0f");g.addColorStop(1,cl+"00");
    ctx.fillStyle=g;ctx.fillRect(x-w/2,y,w,h);
   }
  }
  ctx.restore();
 }
 arenaEdgeAccents(ctx,ca,aa,cb,ab,size.scale,recipe);
 if((meta.league==="ncaam"||meta.league==="wnba")&&!assets.cinematic){
  const caption=assets.realVenue&&meta.venueName?meta.venueName.toUpperCase():(meta.league==="wnba"?"ILLUSTRATED BASKETBALL ARENA":"ILLUSTRATED COLLEGE ARENA");
  rounded(ctx,410,74,460,36,6,"#091525db",null);
  sport(ctx,caption,640,100,436,23,"#fff",{italic:false,family:"ThumbInter",stretch:1,outline:0});
 }
 // The venue sign belongs to the selected image itself. Never stamp a generic
 // venue name on top of the architecture; unsigned backdrops stay unsigned.
 // Keep the logos large, with plenty of clear room around the center VS.
 glowCrest(ctx,assets.la,a,layout.left,ba,ca,aa,meta.league,size.scale);
 glowCrest(ctx,assets.lb,b,layout.right,bb,cb,ab,meta.league,size.scale);
 // Move the entire VS artwork, including lightning and all highlights, together.
 ctx.save();ctx.translate(layout.vs.x,layout.vs.y);ctx.scale(layout.vs.width/231,layout.vs.width/231*(.93+Math.min(9,Math.floor((recipe.vsForm??.5)*10))*.035));ctx.translate(-640,-355);
 // Original hand-cut letterforms, deliberately sharp and kinetic, read at 200px.
 ctx.save();ctx.translate(640,355);
 const v=[[-119,-61],[-104,-69],[-92,-82],[-85,-58],[-75,14],[-31,-69],[-7,-82],[11,-88],[-51,28],[-79,77],[-92,64],[-99,25],[-112,-24]];
 const ss=[[89,-82],[117,-78],[105,-55],[75,-47],[50,-30],[45,-16],[79,-25],[95,-15],[100,3],[90,26],[67,53],[38,70],[9,78],[-5,68],[9,44],[39,35],[63,18],[69,7],[39,15],[20,12],[7,-3],[16,-29],[34,-52],[59,-69]];
 const white=ctx.createLinearGradient(0,-90,0,85);white.addColorStop(0,"#ffffff");white.addColorStop(.5,"#fffef9");white.addColorStop(.72,"#e2e8ef");white.addColorStop(1,"#ffffff");
 ctx.lineJoin="round";ctx.shadowColor="#03060c";ctx.shadowBlur=10*size.scale;ctx.shadowOffsetY=5*size.scale;ctx.strokeStyle="#03060d";ctx.lineWidth=8;
 for(const glyph of [v,ss]){poly(ctx,glyph);ctx.stroke();ctx.fillStyle=white;ctx.fill()}
 ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.globalAlpha=.7;ctx.strokeStyle="#ffffff";ctx.lineWidth=1.8;
 ctx.beginPath();ctx.moveTo(-104,-62);ctx.lineTo(-91,-70);ctx.lineTo(-82,-35);ctx.stroke();
 ctx.beginPath();ctx.moveTo(30,-34);ctx.lineTo(51,-55);ctx.lineTo(87,-72);ctx.stroke();ctx.restore();
 ctx.restore();
 // Compact, angled original live badge with a crisp red border.
 const badgeW=meta.final?190:155,notch=10+Math.floor((recipe.badge??.5)*6)*2;
 ctx.save();ctx.shadowColor="#000a";ctx.shadowBlur=9*size.scale;
 poly(ctx,[[23,20],[23+badgeW,20],[23+badgeW-notch,65],[23,65],[15,54],[15,31]]);ctx.fillStyle=meta.final?"#263447":"#b81028";ctx.fill();ctx.strokeStyle=meta.final?"#a3afc2":"#ff7c87";ctx.lineWidth=2;ctx.stroke();ctx.restore();
 ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(39,42,7,0,Math.PI*2);ctx.fill();
 sport(ctx,meta.final?"FINAL":"LIVE",meta.final?123:108,53,badgeW-51,34,"#fff",{italic:true,family:"ThumbInter",stretch:1,outline:0});
}

export function renderThumbnail(canvas,model,assets,resolution="720",style="1",recipe=null){
 if(thumbnailStyle(style)==="4"){renderArenaGlow(canvas,model,assets,resolution,recipe||createArenaGlowRecipe());return}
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
 let selected="",generated="",token=0,filename="nba-live-scoreboard.jpg",ready=false,cachedRender=null,exporting=false,venueState=null,appliedCredit="",lastStyle="1";
 try{venueSA.checked=localStorage.getItem("cf-venue-sharealike")==="yes"}catch{}
 const usesVenuePhoto=()=>["2","4"].includes(thumbnailStyle(styleControl.value));
 const venueBusy=()=>usesVenuePhoto()&&!!(venueState?.busy||venueState?.artFailed);
 function updateDownload(){dl.disabled=!ready||exporting||venueBusy();shuffle.disabled=!ready||exporting}
 function syncVenueCredit(){
  const art=thumbnailStyle(styleControl.value)==="4"?venueState?.preparedCurrent:null;
  const photo=usesVenuePhoto()&&venueState?.current?venueState.current:null;
  if(appliedCredit&&desc.value.includes(appliedCredit))desc.value=desc.value.replace(appliedCredit,"");
  appliedCredit=art?(art.source?"\n\nThumbnail: AI-assisted venue illustration, inspired by archival reference by "+art.author+" (Wikimedia Commons, "+art.license+"). Reference: "+art.source+" | License: "+art.licenseUrl+". Not a current photograph.":"\n\nThumbnail: AI-assisted architectural illustration of "+art.aliases[0]+". Not a photograph; architectural details are illustrative."):photo?venueCredit(photo,venueState.venue):["ncaam","wnba"].includes(venueState?.league)&&usesVenuePhoto()?"\n\nThumbnail background: fictional basketball arena illustration; not a photograph of the match venue.":"";
  if(appliedCredit&&!desc.value.includes(appliedCredit))desc.value+=appliedCredit;
  venueCreditBox.hidden=!photo&&!art;
  if(art){$("yt-venue-credit-text").textContent=art.source?"AI-assisted illustration · reference: "+art.author+" · "+art.license:"AI-assisted architectural illustration · not a photograph";$("yt-venue-source").hidden=!art.source;if(art.source)$("yt-venue-source").href=art.source;$("yt-venue-license").hidden=!art.licenseUrl;if(art.licenseUrl)$("yt-venue-license").href=art.licenseUrl;}
  if(photo){
   $("yt-venue-source").hidden=false;
   $("yt-venue-credit-text").textContent=photo.author+" · "+photo.license+(photo.shareAlike?" · Share-alike: adapted photo background must retain its license.":"");
   $("yt-venue-source").href=photo.source;$("yt-venue-license").hidden=!photo.licenseUrl;
   if(photo.licenseUrl)$("yt-venue-license").href=photo.licenseUrl;
  }
 }
 function updateVenueOptions(){
  const state=venueState;
  venueSelect.textContent="";
  venueSelect.add(new Option(thumbnailStyle(styleControl.value)==="4"&&!["ncaam","wnba"].includes(state?.league)?"Auto · cinematic venue only":"Auto · actual venue if available","auto"));
  if(thumbnailStyle(styleControl.value)==="4"&&cinematicVenue(state?.venue))venueSelect.add(new Option("Cinematic illustration · integrated sign","cinematic"));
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
  venueControls.hidden=!usesVenuePhoto();shuffle.hidden=!["3","4"].includes(thumbnailStyle(styleControl.value));shuffle.textContent=thumbnailStyle(styleControl.value)==="4"?"New layout":"Shuffle design";
  if(venueState)venueName.textContent=displayText(venueState.venue?.name)||"Venue not supplied";
  syncVenueCredit();updateDownload();
 }
 async function applyVenueChoice(choice){
  const v=venueState;if(!v||!cachedRender)return;
  const serial=++v.revision,base=cachedRender;
  v.choice=choice;v.busy=true;v.artFailed=false;v.current=null;v.preparedCurrent=null;base.assets.arena=base.assets.illustrativeArena;base.assets.realVenue=false;base.assets.cinematic=false;base.model.meta.venueName="";
  syncVenueCredit();updateVenueOptions();updateDownload();
  try{
   const art=thumbnailStyle(styleControl.value)==="4"&&(choice==="auto"||choice==="cinematic")?cinematicVenue(v.venue):null;
   if(art){
    venueStatus.textContent="Loading cinematic venue illustration…";
    let im=await image(art.file,12000);
    if(!im&&v===venueState&&serial===v.revision)im=await image(art.file+"?v=3.23",12000);
    if(v!==venueState||serial!==v.revision||base!==cachedRender)return;
    if(im){v.preparedCurrent=art;base.assets.arena=im;base.assets.cinematic=true;base.assets.cropSky=art.cropSky;venueStatus.textContent=(v.venue.homeFallback?"Home venue · inferred from confirmed non-neutral fixture":"Reported match venue")+" · "+displayText(v.venue.name)+" · AI illustration (not a photograph).";}
   }
   if(v.preparedCurrent){
    // The embedded sign is part of the artwork, never a text overlay.
   }else if(art){
    v.artFailed=true;venueStatus.textContent="Venue illustration could not load. Generate again to retry, or choose Illustrative arena explicitly.";
   }else if(choice==="auto"&&thumbnailStyle(styleControl.value)==="4"&&!["ncaam","wnba"].includes(v.league)){
    venueStatus.textContent="No prepared cinematic artwork for this venue yet. Generic illustration shown; select an actual photo manually if preferred.";
   }else if(choice==="illustration"||choice==="cinematic"){
    venueStatus.textContent="Illustrative background selected, not the actual match venue.";
   }else{
    const candidates=choice==="auto"?(["ncaam","wnba"].includes(v.league)?collegeThumbnailChoices(v.photos,v.gameId,venueSA.checked):automaticVenueChoices(v.photos,v.gameId,venueSA.checked)):[v.photos[Number(choice)]].filter(Boolean);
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
   if(usesVenuePhoto()){try{renderSelected()}catch{v.current=null;v.preparedCurrent=null;base.assets.arena=base.assets.illustrativeArena;base.assets.realVenue=false;base.assets.cinematic=false;base.model.meta.venueName="";v.artFailed=!!art;venueStatus.textContent=art?"Venue render failed. Regenerate or choose Illustrative arena.":"Photo could not be exported. Illustrative background shown.";renderSelected()}}
   syncVenueCredit();
  }finally{
   if(v===venueState&&serial===v.revision){v.busy=false;updateVenueOptions();updateDownload()}
  }
 }
 async function ensureVenuePhotos(){
  const v=venueState;if(!usesVenuePhoto()||!v||!cachedRender||v.started)return;
  v.started=true;v.busy=true;v.resolving=true;updateVenueOptions();updateDownload();
  try{
   // Always prefer an actual reported stadium. A qualified name or summary
   // header may resolve a venue omitted by the board.
   if(!v.venue||!cinematicVenue(v.venue)){
    venueStatus.textContent="Checking the match venue…";
    let summary=v.summary; if(!summary)try{summary=await loadLeagueSummary(v.gameId,v.league)}catch{}
    if(v!==venueState)return;
    v.summary=summary;
    v.venue=eventVenue(v.event,summary)||homeVenueForEvent(v.event,summary,v.league);
    if(v.league==="wnba")v.venue=wnbaVenueProfile(v.venue);
    if(v.league==="ncaam")v.venue=collegeVenueProfile(v.venue,ordered(competition(v.event))[1]?.team);
    venueName.textContent=displayText(v.venue?.name)||"Venue not supplied";
   }
   v.resolving=false;
   if(!v.venue){v.busy=false;venueStatus.textContent="No confirmed match or home venue. Generic illustration shown.";updateVenueOptions();updateDownload();return;}
   if(thumbnailStyle(styleControl.value)==="4"&&cinematicVenue(v.venue)){
    await applyVenueChoice("auto");
    // Photo lookup is optional and must not replace the local cinematic image.
    try{const photos=await getVenuePhotos(v.venue);if(v===venueState){v.photos=photos;updateVenueOptions()}}catch{}
    return;
   }
   venueStatus.textContent="Finding reusable photos of "+displayText(v.venue.name)+"…";
   const photos=await getVenuePhotos(v.venue);
   if(v!==venueState)return;
   v.photos=photos;v.busy=false;
   await applyVenueChoice("auto");
  }catch{
   if(v!==venueState)return;
   v.resolving=false;v.busy=false;v.started=false;if(thumbnailStyle(styleControl.value)==="4"&&cinematicVenue(v.venue)){await applyVenueChoice("auto");return;}venueStatus.textContent="Venue photo service unavailable. Illustrative background shown. Regenerate to retry.";
   updateVenueOptions();updateDownload();
  }
 }
 venueSelect.onchange=()=>{void applyVenueChoice(venueSelect.value)};
 venueSA.onchange=()=>{
  try{localStorage.setItem("cf-venue-sharealike",venueSA.checked?"yes":"no")}catch{}
  if(venueState?.started)void applyVenueChoice("auto");
 };
 try{if(localStorage.getItem("cf-thumbnail-quality")==="1080")resolution.value="1080";styleControl.value=thumbnailStyle(localStorage.getItem("cf-thumbnail-style"))}catch{}
 lastStyle=thumbnailStyle(styleControl.value);previewStyle.value=styleControl.value;shuffle.hidden=!["3","4"].includes(thumbnailStyle(styleControl.value));shuffle.textContent=thumbnailStyle(styleControl.value)==="4"?"New layout":"Shuffle design";
 function showResolution(){const size=thumbnailSize(resolution.value);resolutionLabel.textContent=size.width+" × "+size.height+" · JPG · "+(thumbnailStyle(styleControl.value)==="3"?"Random":thumbnailStyle(styleControl.value)==="4"?"Arena Glow":"Style "+thumbnailStyle(styleControl.value));return size}
 showResolution();
 function renderSelected(){if(!cachedRender)return;ready=false;dl.disabled=shuffle.disabled=true;const style=thumbnailStyle(styleControl.value);if(style==="3"&&!cachedRender.recipe)cachedRender.recipe=createRandomRecipe();if(style==="4"&&!cachedRender.arenaRecipe)cachedRender.arenaRecipe=createArenaGlowRecipe();const a=cachedRender.assets;const assets=style!=="4"&&a.cinematic?{...a,arena:a.illustrativeArena,realVenue:false,cinematic:false}:a;renderThumbnail(can,cachedRender.model,assets,resolution.value,style,style==="4"?cachedRender.arenaRecipe:cachedRender.recipe);can.toDataURL("image/jpeg",.85);ready=true;updateDownload()}
 resolution.onchange=()=>{
  const size=showResolution();
  try{localStorage.setItem("cf-thumbnail-quality",String(size.height))}catch{}
  if(!cachedRender)return;
  try{renderSelected();$("yt-status").textContent="Thumbnail ready in "+size.label+" ("+size.width+" × "+size.height+")."}
  catch{$("yt-status").textContent="Thumbnail render failed. Try generating again."}
 };
 function changeStyle(value){
  const previous=lastStyle;const style=thumbnailStyle(value);lastStyle=style;styleControl.value=previewStyle.value=style;showResolution();
  try{localStorage.setItem("cf-thumbnail-style",style)}catch{}
  updateVenueVisibility();updateVenueOptions();
  if(!cachedRender)return;
  try{renderSelected();$("yt-status").textContent="Style "+style+" thumbnail ready."}
  catch{$("yt-status").textContent="Thumbnail render failed. Try generating again."}
  if(usesVenuePhoto()){if(venueState?.started&&!venueState.resolving&&previous!==style)void applyVenueChoice(venueState.choice==="cinematic"?"auto":venueState.choice);else void ensureVenuePhotos();}
 }
 styleControl.onchange=()=>changeStyle(styleControl.value);
 previewStyle.onchange=()=>changeStyle(previewStyle.value);
 shuffle.onclick=()=>{if(!cachedRender||!ready||exporting)return;if(thumbnailStyle(styleControl.value)==="4")cachedRender.arenaRecipe=createArenaGlowRecipe();else cachedRender.recipe=createRandomRecipe();try{renderSelected();$("yt-status").textContent="New thumbnail layout ready."}catch{$("yt-status").textContent="Thumbnail render failed. Try generating again."}};
 function count(){ $("yt-title-count").textContent=title.value.length+"/100";const used=Math.max(tags.value.length,tagCost(tags.value));$("yt-tags-count").textContent=used+"/"+TAG_LIMIT+" characters";tags.setCustomValidity(used>TAG_LIMIT?"Keep tags within 500 characters.":""); }
 title.addEventListener("input",count);tags.addEventListener("input",count);
 async function copyText(text,el){try{await navigator.clipboard.writeText(text);$("yt-status").textContent="Copied to clipboard."}catch{if(el){el.focus();el.select()}$("yt-status").textContent=el?"Text selected — press Ctrl+C to copy.":"Copy failed; copy the individual fields."}}
 panel.querySelectorAll("[data-copy-field]").forEach(b=>b.addEventListener("click",()=>{const e=$(b.dataset.copyField);copyText(e.value,e)}));
 copyAll.onclick=()=>copyText("TITLE\n"+title.value+"\n\nDESCRIPTION\n"+desc.value+"\n\nTAGS (YouTube Studio Tags field)\n"+tags.value);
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
  const ac=getAudioSettings();const meta=generateMetadata(event,{musicEnabled:ac.music&&Number(ac.mv)>0,league,summary});title.value=meta.title;desc.value=meta.description;tags.value=meta.tags;count();venueState={venue:league==="wnba"?wnbaVenueProfile(eventVenue(event,summary)||homeVenueForEvent(event,summary,league)):league==="ncaam"?collegeVenueProfile(eventVenue(event,summary)||homeVenueForEvent(event,summary,league),home.team):eventVenue(event,summary),event,summary,gameId:event.id,league,photos:[],choice:"auto",current:null,started:false,busy:false,revision:0};venueStatus.textContent="Venue photo lookup begins for City Clash or Arena Glow.";updateVenueVisibility();updateVenueOptions();$("yt-match").textContent=full(away.team)+" vs "+full(home.team)+" · "+meta.date;
  $("yt-status").textContent="Generating thumbnail with the selected matchup…";$("yt-assets-status").textContent="Loading team logos and city artwork";$("yt-canvas-loading").hidden=false;panel.scrollIntoView({behavior:"smooth",block:"start"});
  const [la,lb,cityA,cityB,leagueMark,arena,glowArena]=await Promise.all([image(leagueLogo(away.team,league)),image(leagueLogo(home.team,league)),image(cityAsset(away.team,league)),image(cityAsset(home.team,league)),image(LEAGUE_MARKS[league]),image(league==="ncaam"?COLLEGE_ILLUSTRATION:isBasketball(league)?"stadium/basketball-clash.jpg":"stadium/football.jpg"),image(league==="ncaam"?COLLEGE_ILLUSTRATION:isBasketball(league)?"stadium/cinematic-nba.webp":league==="ncaaf"?"stadium/cinematic-ncaaf.webp":"stadium/cinematic-nfl.webp"),document.fonts.load('italic 700 92px ThumbSport').catch(()=>null),document.fonts.load('700 44px ThumbInter').catch(()=>null)]);if(serial!==token)return;
  try{cachedRender={model:{a:away.team,b:home.team,meta},assets:{la,lb,cityA,cityB,leagueMark,arena,glowArena,illustrativeArena:arena,realVenue:false}};renderSelected();filename="Flagged_Out_"+league.toUpperCase()+"_"+leagueCode(away.team,league)+"_vs_"+leagueCode(home.team,league)+"_"+new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(event.date))+".jpg";
   const n=[cityA,cityB].filter(Boolean).length,logos=[la,lb].filter(Boolean).length;$("yt-assets-status").textContent=logos+"/2 team logos · "+(leagueMark?"league logo":"league text")+" · "+n+"/2 backgrounds";$("yt-status").textContent=n===2&&logos===2&&leagueMark?"YouTube pack ready.":"YouTube pack ready · unavailable images use branded text or team-color graphics.";
  }catch(e){ready=false;$("yt-status").textContent="Thumbnail could not be rendered. Title, description and tags are ready."}
  finally{$("yt-canvas-loading").hidden=true;gen.disabled=false;gen.innerHTML='<span class="yt-icon">▶</span> Generate for YouTube'}
  if(usesVenuePhoto())void ensureVenuePhotos();
 }
 gen.addEventListener("click",generate);
 return {selectionChanged(id){id=String(id||"");if(id===selected)return;selected=id;if(generated&&id!==generated){token++;ready=false;cachedRender=null;venueState=null;appliedCredit="";shuffle.disabled=true;panel.hidden=true;dl.disabled=true;copyAll.disabled=true;gen.innerHTML='<span class="yt-icon">▶</span> Generate for YouTube';generated=""}}};
}
