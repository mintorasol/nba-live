// Pregame NBA broadcasts only show editorial subjects specific to this matchup.
// Generic league history, headlines, standings pages and unrelated games belong outside the pregame carousel.
export function matchupPregameScenes(scenes,league){
 if(league!=='nba')return scenes;
 return scenes.filter(s=>!(/^(league-leader-|standing-|standings-|playoff-)/.test(s.id)||['headlines','around-pre','around','playoffs'].includes(s.id)));
}
const number=v=>v!==undefined&&v!==null&&String(v).trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
const id=v=>String(v?.id??v??'');
// A drive must belong to the released possession and end at the released play.
// Never show a completed drive report ahead of the replay buffer.
export function driveTracker(drive,play,situation){
 if(!drive||!play||!situation?.possession)return null;
 const rows=Array.isArray(drive.plays)?drive.plays:[];
 const last=rows.at(-1);
 if(!last||!id(play.id)||id(last.id)!==id(play.id))return null;
 const owner=id(drive.team?.id||last.end?.team?.id||last.team?.id);
 if(!owner||owner!==id(situation.possession))return null;
 if(play.scoringPlay||/interception|fumble recovery|punt|end of|turnover on downs/i.test(play.type?.text||''))return null;
 const count=number(drive.playCount)??rows.length;
 const yards=number(drive.yards);
 const elapsed=drive.timeElapsed?.displayValue;
 return {owner,count,yards,elapsed:typeof elapsed==='string'?elapsed:''};
}
export function redZoneState(situation){
 const distance=number(situation?.distance);
 return situation?.possession&&[1,-1].includes(situation.direction)&&distance!==null&&distance>0&&distance<=20?{distance,direction:situation.direction}:null;
}
