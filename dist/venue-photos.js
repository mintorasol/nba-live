// Venue-specific Wikimedia Commons photographs. Never infer the arena from
// the home team: neutral-site and playoff games can be played elsewhere.
import {competition} from "./data.js";
import {VENUE_CATALOG} from "./venue-catalog.js";
import {WNBA_PHOTOS} from "./wnba-venues.js";
import {COLLEGE_PHOTOS} from "./college-photo-catalog.js";
const WIKI="https://en.wikipedia.org/w/api.php";
const COMMONS="https://commons.wikimedia.org/w/api.php";
const memo=new Map();
const normalized=s=>String(s??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const textOf=v=>{
 const s=String(v??"");
 if(typeof DOMParser!=="undefined")return (new DOMParser().parseFromString(s,"text/html").body.textContent||"").replace(/\s+/g," ").trim();
 return s.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
};
export function eventVenue(event,summary=null){
 for(const venue of [summary?.gameInfo?.venue,competition(summary)?.venue,competition(event)?.venue,event?.venue]){
 const name=String(venue?.fullName||venue?.name||venue?.shortName||(typeof venue==="string"?venue:"")).trim();
 if(!name||name.length>150||/^(?:tbd|tba|unknown|to be determined|arena|stadium|neutral site)$/i.test(name))continue;
 return {name,city:String(venue?.address?.city||venue?.city||"").trim(),state:String(venue?.address?.state||venue?.state||"").trim(),id:String(venue?.id||"")};
 }
 return null;
}
const blockedName=/\b(?:logo|icon|map|diagram|flag|coat of arms|crest|wordmark|floor plan|rendering|poster|seating chart|ticket|mascot|player|jersey|uniform|screenshot|seal|signature|banner|construction|demolition|concert|wrestling)\b/i;
export function rankVenueFile(filename,venue,article,isLead=false){
 const f=String(filename||"");
 if(!/\.(?:jpe?g|png|webp)$/i.test(f)||blockedName.test(f.replace(/[_-]/g," ")))return -1;
 const key=normalized(f),names=[normalized(venue),normalized(article)].filter(x=>x.length>=4);
 const matches=names.some(n=>key.includes(n));
 if(!isLead&&!matches)return -1;
 let score=(matches?55:0)+(isLead?30:0);
 if(/\b(?:exterior|outside|facade|entrance|front|plaza)\b/i.test(key))score+=75;
 if(/\b(?:aerial|panorama|panoramic|night|sunset|dusk)\b/i.test(key))score+=20;
 if(/\b(?:interior|inside|court|field)\b/i.test(key))score+=5;
 return score;
}
function safeUrl(value,hosts){
 try{const url=new URL(value);return url.protocol==="https:"&&hosts.includes(url.hostname)?url.href:""}catch{return ""}
}
function licenseFor(info){
 const ex=info.extmetadata||{},name=textOf(ex.LicenseShortName?.value),licenseUrl=safeUrl(String(ex.LicenseUrl?.value||"").replace(/^http:\/\//i,"https://"),["creativecommons.org","www.creativecommons.org","creativecommons.org.cn"]);
 const author=textOf(ex.Artist?.value||ex.Credit?.value).slice(0,220);
 const ccBy=/^CC BY [1-4]\.0(?:\s+[A-Za-z ]+)?$/i.test(name),sa=/^CC BY-SA [1-4]\.0(?:\s+[A-Za-z ]+)?$/i.test(name);
 const free=/^(?:CC0(?: 1\.0)?|Public domain|PDM(?: 1\.0)?)$/i.test(name);
 if(!ccBy&&!sa&&!free)return null;
 if((ccBy||sa)&&(!author||!licenseUrl))return null;
 if(ccBy&&!/\/licenses\/by\//i.test(licenseUrl))return null;
 if(sa&&!/\/licenses\/by-sa\//i.test(licenseUrl))return null;
 if(ex.Restrictions?.value&&textOf(ex.Restrictions.value)&&!/^none$/i.test(textOf(ex.Restrictions.value)))return null;
 return {license:name,licenseUrl,author:author||"Author not listed",shareAlike:sa};
}
export function photoFromPage(page,rank){
 if(page?.missing||!page?.imageinfo?.length||!Number.isFinite(rank)||rank<0)return null;
 const info=page.imageinfo[0],width=Number(info.width),height=Number(info.height);
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<900||height<470||width/height<1.05||!/^image\/(?:jpeg|png|webp)$/i.test(info.mime||""))return null;
 const url=safeUrl(info.thumburl,["upload.wikimedia.org","thumb.wikimedia.org"])||safeUrl(info.url,["upload.wikimedia.org"]),source=safeUrl(info.descriptionurl,["commons.wikimedia.org"]);
 const license=licenseFor(info);
 if(!url||!source||!license)return null;
 const name=textOf(info.extmetadata?.ObjectName?.value||page.title?.replace(/^File:/i,"")).slice(0,170);
 return {id:page.title,name,url,source,width,height,rank,...license};
}
async function query(endpoint,params,signal){
 const url=new URL(endpoint);
 url.search=new URLSearchParams({action:"query",format:"json",formatversion:"2",origin:"*",...params}).toString();
 const response=await fetch(url.href,{signal,headers:{Accept:"application/json"}});
 if(!response.ok)throw new Error("Venue image provider HTTP "+response.status);
 const result=await response.json();if(result.error)throw new Error("Venue image provider error");
 return result.query?.pages||[];
}
async function collegeCommonsSearch(venue){
 if(!(venue.college||venue.wnba)||venue.ambiguous||!venue.city)return [];
 const signal=AbortSignal.timeout(7000),name=venue.articleName||venue.name;
 const pages=await query(COMMONS,{generator:"search",gsrnamespace:"6",gsrlimit:"12",gsrsearch:'"'+name.replace(/"/g,'')+'" "'+venue.city.replace(/"/g,'')+'"',prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"1600",iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist|Credit|ObjectName|Restrictions|ImageDescription"},signal);
 const key=normalized(name).replace(/ /g,''), city=normalized(venue.city),school=normalized(venue.school);
 return pages.flatMap(page=>{
  const file=page.title||'',description=normalized(textOf(page.imageinfo?.[0]?.extmetadata?.ImageDescription?.value)),filename=normalized(file),content=filename+" "+description;
  if(blockedName.test(file.replace(/[_-]/g," "))||!content.replace(/ /g,'').includes(key)||![city,school].filter(x=>x.length>=3).some(x=>content.includes(x)))return [];
  const rank=rankVenueFile(file,name,name,true),p=photoFromPage(page,rank);
  return p?[p]:[];
 }).sort((a,b)=>b.rank-a.rank).slice(0,5);
}
async function resolvePhotos(venue){
 const signal=AbortSignal.timeout(10500);
 if(venue.college&&venue.ambiguous)return [];
 // Request an exact venue article; redirects handle most sponsor-name changes.
 // Do not fuzzy-search an ambiguous stadium or substitute another team's arena.
 const articles=await query(WIKI,{titles:venue.articleName||venue.name,redirects:"1",prop:"pageimages|images|pageprops"+((venue.college||venue.wnba)?"|extracts":""),...((venue.college||venue.wnba)?{exintro:"1",explaintext:"1",exchars:"1200"}:{}),piprop:"name",pilicense:"free",imlimit:"50"},signal);
 const article=articles.find(p=>!p.missing&&p.ns===0&&!Object.hasOwn(p.pageprops||{},"disambiguation"));
 if(!article)return [];
 // For college sports, validate the article's identity with the reported
 // city or catalogued school rather than accepting an unrelated arena.
 if(venue.college||venue.wnba){
  const key=normalized(article.title),expected=normalized(venue.articleName||venue.name);
  const intro=normalized(article.extract),city=normalized(venue.city),school=normalized(venue.school);
  const evidence=[city,school].filter(x=>x.length>=3);
  const matchName=key===expected||key.includes(expected)||expected.includes(key);
  const matchLocation=evidence.length>0&&evidence.some(x=>intro.includes(x));
  if(!matchName&&!matchLocation)return [];
  if(evidence.length>0&&!matchLocation&&intro)return [];
 }
 const lead=article.pageimage?"File:"+article.pageimage:null;
 const candidates=[...new Set([lead,...(article.images||[]).map(x=>x.title)].filter(Boolean))];
 const ranked=candidates.map(title=>({title,rank:rankVenueFile(title,venue.name,article.title,title===lead)})).filter(x=>x.rank>=0).sort((a,b)=>b.rank-a.rank).slice(0,16);
 if(!ranked.length)return [];
 const pages=await query(COMMONS,{titles:ranked.map(x=>x.title).join("|"),redirects:"1",prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiurlwidth:"1600",iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist|Credit|ObjectName|Restrictions"},signal);
 const ranking=new Map(ranked.map(x=>[normalized(x.title),x.rank]));
 return pages.map(page=>photoFromPage(page,ranking.get(normalized(page.title))??rankVenueFile(page.title,venue.name,article.title,false))).filter(Boolean).sort((a,b)=>Number(a.shareAlike)-Number(b.shareAlike)||b.rank-a.rank).slice(0,8);
}
export async function getVenuePhotos(venue){
 if(!venue?.name||venue.college&&venue.ambiguous)return [];
 const key=[(venue.college||venue.wnba)?"college":"other",normalized(venue.name),normalized(venue.city),normalized(venue.state)].join("|");
 if(memo.has(key))return memo.get(key);
 const starter=[...VENUE_CATALOG,...(venue.college?COLLEGE_PHOTOS:[]),...(venue.wnba?WNBA_PHOTOS:[])].filter(p=>p.aliases.some(n=>normalized(n)===normalized(venue.name)||normalized(n)===normalized(venue.articleName))&&(!p.city||!venue.city||normalized(p.city)===normalized(venue.city)));
 const pending=(async()=>{
  let remote=[];try{remote=await resolvePhotos(venue)}catch(e){if(!starter.length&&!venue.college&&!venue.wnba)throw e}
  if((venue.college||venue.wnba)&&!remote.length&&!starter.length)try{remote=await collegeCommonsSearch(venue)}catch{}
  if((venue.college||venue.wnba)&&!remote.length&&!starter.length)throw new Error("No verified reusable venue photograph found");
  const found=new Map();for(const photo of [...starter,...remote])if(!found.has(normalized(photo.id)))found.set(normalized(photo.id),photo);
  return [...found.values()].sort((a,b)=>Number(a.shareAlike)-Number(b.shareAlike)||b.rank-a.rank).slice(0,12);
 })();
 memo.set(key,pending);
 try{return await pending}catch(e){memo.delete(key);throw e}
}
// Stable variation by match ID: different matches at the same venue may pick
// different eligible photographs, while re-exporting the same event is stable.
export function automaticVenueChoices(photos,gameId,allowShareAlike=false){
 const eligible=photos.filter(p=>allowShareAlike||!p.shareAlike);
 if(!eligible.length)return [];
 let hash=0;for(const c of String(gameId||""))hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
 const i=hash%eligible.length;
 return [...eligible.slice(i),...eligible.slice(0,i)].slice(0,3);
}
export function venueCredit(photo,venue){
 if(!photo)return "";
 const shareAlike=photo.shareAlike?" The adapted photo background is available under the same "+photo.license+" license; separate team marks remain their respective owners' property.":"";
 return "\n\nThumbnail background: "+(photo.name||venue?.name||"Venue photograph")+" — "+photo.author+" (Wikimedia Commons, "+photo.license+"). Source: "+photo.source+(photo.licenseUrl?" | License: "+photo.licenseUrl:"")+". Archival venue photo, cropped and colour-treated."+shareAlike;
}

export function collegeThumbnailChoices(photos,gameId,allowShareAlike=false){
 const allowed=photos.filter(p=>allowShareAlike||!p.shareAlike);
 const exterior=allowed.filter(p=>p.exterior||/exterior|outside|facade|entrance|plaza/i.test(p.name+' '+p.id));
 const nonInterior=allowed.filter(p=>!p.interior&&!/interior|inside|court/i.test(p.name+' '+p.id));
 return automaticVenueChoices(exterior.length?exterior:nonInterior.length?nonInterior:allowed,gameId,allowShareAlike);
}
