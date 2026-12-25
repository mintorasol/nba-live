// Original football replay graphics. The longitudinal yard-axis illustration
// never pretends to know a player's exact route, formation, or lateral position.
import {parseFieldYard} from './football-data.js';
import {classifyEvent} from './event-notifications.js?v=3.10';
const id=v=>String(v?.id??v??'');
const n=(v,lo,hi)=>v!=null&&String(v).trim()!==''&&Number.isFinite(+v)&&+v>=lo&&+v<=hi?+v:null;
const text=p=>[p?.type?.text,p?.shortDescription,p?.text,p?.shortText].filter(Boolean).join(' ');
export function footballFeature(p){
 const classified=classifyEvent(p,true);
 if(!classified||!['TOUCHDOWN','FIELD GOAL','SAFETY','INTERCEPTION','FUMBLE RECOVERY'].includes(classified.title))return null;
 return classified;
}
function endpoint(point,away,home){
 const parsed=parseFieldYard(point?.yardLineText||point?.downDistanceText,away,home);
 if(parsed!==null)return parsed;
 const d=n(point?.yardsToEndzone,0,100),pid=id(point?.team);
 if(d===null)return null;
 return pid===id(away)?100-d:pid===id(home)?d:null;
}
export function touchdownPath(p,away,home){
 const event=footballFeature(p);
 if(event?.title!=='TOUCHDOWN')return null;
 const team=id(p?.team),dir=team===id(away)?1:team===id(home)?-1:0;
 if(!dir)return null;
 const raw=text(p),endzone=dir===1?100:0;
 let from=endpoint(p.start,away,home),to=endpoint(p.end,away,home);
 const type=String(p.type?.text||'');
 const normal=/rush|run|pass|reception/i.test(type)&&!/intercept|fumble|return|penalty|no play/i.test(raw);
 const gain=n(p.statYardage,1,100);
 // A confirmed touchdown supplies the goal line; for regular run/pass only,
 // official yardage can establish the start when the provider omits it.
 if(normal){
  to=endzone;
  if(from===null&&gain!==null)from=endzone-dir*gain;
 }
 if(from===null||to===null||from===to)return null;
 if(to!==endzone||Math.sign(to-from)!==dir)return null;
 return {from,to,direction:dir,yards:gain};
}
export function quarterFeature(before,after,latest,phase){
 if(!before||!after)return null;
 const old=Number(before.period),cur=Number(after.period),type=after.type||{},description=[type.name,type.description,latest?.type?.text,latest?.text].join(' ');
 const end=/END_OF_(?:1ST|3RD|FIRST|THIRD)_QUARTER|end (?:of )?(?:the )?(?:1st|first|3rd|third) quarter|end period|end quarter [13]/i.test(description);
 const lp=Number(latest?.period?.number??latest?.period);
 const ended=lp===1||lp===3?lp:cur===1||cur===3?cur:old;
 if(cur>old&&cur>=2&&cur<=4&&String(after.displayClock)==='15:00')return {key:'start:'+cur,title:({2:'2ND',3:'3RD',4:'4TH'})[cur]+' QUARTER',kicker:'START OF QUARTER'};
 if(end&&(ended===1||ended===3)&&(phase==='timeout'||String(after.displayClock)==='0:00'))return {key:'end:'+ended,title:'END OF '+(ended===1?'1ST':'3RD')+' QUARTER',kicker:'QUARTER BREAK'};
 return null;
}
