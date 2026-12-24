// NFL/NCAAF only: choose newer reported data from the independent scoreboard
// and summary endpoints. Never estimate game time, score or ball position.
import {competition,ordered,state} from "./data.js";
import {footballPlays,arr} from "./football-data.js";
const phase={pre:0,in:1,post:2};
function sec(v){const m=String(v??"").match(/^(\d+):(\d{2})(?:\.\d+)?$/);return m?+m[1]*60+ +m[2]:null}
const clock=c=>sec(c?.status?.displayClock)??(typeof c?.status?.clock==="number"?c.status.clock:null);
const period=c=>Number(c?.status?.period)||0;
export function playKey(p){return p?String(p.id??p.sequenceNumber??[p.period?.number,p.clock?.displayValue,p.text||p.shortText].join("|")):""}
function sequence(p){const s=String(p?.sequenceNumber??"");return /^\d+$/.test(s)?BigInt(s):null}
export function comparePlays(a,b){
 if(!a||!b)return a?1:b?-1:0;
 if(playKey(a)===playKey(b))return 0;
 const as=sequence(a),bs=sequence(b);
 if(as!==null&&bs!==null&&as!==bs)return as>bs?1:-1;
 const ap=Number(a.period?.number??a.period)||0,bp=Number(b.period?.number??b.period)||0;
 if(ap&&bp&&ap!==bp)return ap>bp?1:-1;
 const ac=sec(a.clock?.displayValue),bc=sec(b.clock?.displayValue);
 if(ap&&bp&&ac!==null&&bc!==null&&ac!==bc)return ac<bc?1:-1;
 return 0; // No reliable evidence one play is newer.
}
function sum(c){const xs=ordered(c).map(x=>x?.score);return xs.every(x=>x!==null&&x!==undefined&&x!==""&&Number.isFinite(+x))?xs.reduce((a,x)=>a+ +x,0):null}
export function compareCompetitions(a,b,ap,bp){
 if(!a||!b)return a?1:b?-1:0;
 const x=phase[state(a)]??0,y=phase[state(b)]??0;if(x!==y)return x-y;
 if(period(a)!==period(b))return period(a)-period(b);
 // Play sequence is more reliable than a clock corrected by a review.
 const plays=ap&&bp?comparePlays(ap,bp):0;if(plays)return plays;
 const ac=clock(a),bc=clock(b);
 if(ac!==null&&bc!==null&&ac!==bc)return ac<bc?1:-1;
 const sa=sum(a),sb=sum(b);if(sa!==null&&sb!==null&&sa!==sb)return sa-sb;
 return 0;
}
function usable(s){return !!s&&!!(s.possessionText||s.downDistanceText||s.shortDownDistanceText||s.yardLineText||s.lastPlay||s.yardsToEndzone!=null)}
function mergeCompetitors(base,fresh){return arr(fresh?.competitors).map(t=>({...arr(base?.competitors).find(x=>String(x.team?.id)===String(t.team?.id)),...t}))}
export function liveFootballView(summary,event){
 const sc=competition(summary),bc=competition(event),sp=footballPlays(summary).at(-1),bs=bc?.situation,bp=bs?.lastPlay,ss=sc?.situation||summary?.situation;
 const summaryPlay=comparePlays(ss?.lastPlay,sp)>0?ss.lastPlay:sp||ss?.lastPlay;
 const progress=compareCompetitions(bc,sc,bp,summaryPlay),boardNew=progress>0;
 const boardPlayNew=comparePlays(bp,summaryPlay)>0;
 const boardSituation=usable(bs)&&(boardNew||boardPlayNew||!sc||(!usable(ss)&&progress>=0));
 const fresh=boardNew?bc:sc||bc,older=boardNew?sc:bc;
 if(!fresh)return {competition:null,data:summary||{},source:"waiting",fieldSource:"waiting",fieldFresh:false,latest:null};
 const c={...older,...fresh,competitors:mergeCompetitors(older,fresh)};
 // If the fresher scoreboard has no usable position, retain the last known
 // summary situation with an explicit last-known label.
 c.situation=boardSituation?bs:ss;
 const extra=boardSituation&&bp&&(boardPlayNew||!summaryPlay||playKey(bp)===playKey(summaryPlay)||boardNew)&& (bp.text||bp.shortText||bp.type?.text)?[{...bp,_observedPeriod:bc?.status?.period,_observedClock:bc?.status?.displayClock}]:[];
 const data={...summary,competitions:[c],situation:c.situation,plays:[...arr(summary?.plays),...extra]};
 const latest=footballPlays(data).at(-1)||summaryPlay||bp||null;
 return {competition:c,data,source:boardNew||!sc?"scoreboard":"summary",fieldSource:boardSituation?"scoreboard":"summary",fieldFresh:!(boardNew&&!boardSituation&&!!sc),latest};
}
export function gameFingerprint(view){
 const c=view.competition,p=view.latest,s=c?.situation;
 return JSON.stringify([c?.status,c?.competitors?.map(t=>[t.team?.id,t.score,t.linescores]),playKey(p),p?.text,s?.possession,s?.possessionText,s?.downDistanceText,s?.shortDownDistanceText,s?.yardsToEndzone,s?.lastPlay?.id,s?.lastPlay?.text]);
}
