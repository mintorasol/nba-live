// Illustrative football motion: the feed supplies longitudinal positions, not player tracking.
const id=x=>String(x?.id??x??'');
const number=x=>x!=null&&String(x).trim()!==''&&Number.isFinite(+x)?+x:null;
const desc=p=>[p?.type?.text,p?.text,p?.shortText].filter(Boolean).join(' ');
export function schematicPlay(p,sit,away,home){
 if(!p||!sit||/penalty|no play|nullified|overturned|intercept|fumble|return|kick|punt|timeout|incomplete/i.test(desc(p)))return null;
 const type=String(p.type?.text||'');
 const kind=/pass|reception/i.test(type)?'pass':/rush|run|sack/i.test(type)?'rush':null;
 if(!kind)return null;
 const dir=id(p.team)===id(away)?1:id(p.team)===id(home)?-1:0;
 const from=number(sit.trail?.from),to=number(sit.trail?.to);
 if(!dir||from===null||to===null||from===to||from<0||from>100||to<0||to>100)return null;
 return {kind,from,to,dir,side:dir===1?'away':'home'};
}
export function footballSituationEvent(p,sit){
 if(!p)return null;const type=String(p.type?.text||''),text=desc(p);
 if(/overturned|nullified/i.test(text))return null;
 if(/penalty/i.test(type)||/\bpenalty\b/i.test(text))return {title:'PENALTY',value:'FLAG'};
 if(/\bno play\b/i.test(text))return null;
 if(p.scoringPlay&&/extra point/i.test(type))return {title:'EXTRA POINT',value:'+1'};
 if(p.scoringPlay&&/two.point|2.point/i.test(text))return {title:'TWO-POINT CONVERSION',value:'+2'};
 if(/field goal/i.test(type)&&/miss|no good|blocked/i.test(text))return {title:'FIELD GOAL MISSED',value:''};
 if(/incomplete/i.test(type)||/pass incomplete/i.test(text))return {title:'INCOMPLETE PASS',value:''};
 const yd=number(p.statYardage),value=yd===null?'':(yd>0?'+':'')+yd+' YDS';
 if(/first down|1st down/i.test(text)||p.firstDown===true||(!p.scoringPlay&&Number(p.end?.down)===1&&/rush|run|pass|reception/i.test(type)&&yd>0))return {title:'FIRST DOWN',value};
 if(/punt/i.test(type))return {title:'PUNT',value};
 if(/kickoff/i.test(type))return {title:'KICKOFF',value};
 if(/extra point/i.test(type))return {title:'EXTRA POINT ATTEMPT',value:''};
 if(/rush|run/i.test(type))return {title:'RUSH',value};
 if(/pass|reception/i.test(type))return {title:'PASS',value};
 return null;
}
export function footballComment(p,team,score){
 if(!p)return '';const s=String(p.text||p.shortText||p.type?.text||'').replace(/^\(\d{1,2}:\d{2}\)\s*/,'').replace(/^Demo:\s*/i,'').replace(/\s+/g,' ').trim();
 if(!s)return '';const parts=[s.replace(/[.!?]$/,'')+'.'];
 if(p.scoringPlay&&score?.every(v=>number(v)!==null))parts.push('The score is now '+score[0]+' to '+score[1]+'.');
 return parts.join(' ');
}
// Only reported, existing stat rows can cross a milestone. Initial history seeds silently.
export class FootballMilestones{
 constructor(){this.seen=new Map();this.announced=new Set();this.primed=false}
 observe(groups){
  const result=[];
  for(const {teamId,title,labels,rows} of groups){
   const category=/passing/i.test(title)?'PASSING':/rushing/i.test(title)?'RUSHING':/receiving/i.test(title)?'RECEIVING':null;
   const yi=labels.findIndex(l=>/^(YDS|yards)$/i.test(l));if(!category||yi<0)continue;
   for(const row of rows){const athlete=row.athlete,yards=number(row.stats?.[yi]);if(!athlete?.id||yards===null)continue;
    const key=teamId+':'+athlete.id+':'+category,old=this.seen.get(key),thresholds=category==='PASSING'?[300,400,500]:[100,150,200];
    const reached=thresholds.filter(t=>old!==undefined&&old<t&&yards>=t&&!this.announced.has(key+':'+t)).at(-1);
    if(this.primed&&reached){thresholds.filter(t=>t<=reached).forEach(t=>this.announced.add(key+':'+t));result.push({title:reached+'+ '+category+' YARDS',kind:'milestone',teamId,athlete,stats:yards+' reported yards',key:'football:'+key+':'+reached})}
    this.seen.set(key,Math.max(old??-Infinity,yards));
   }
  }
  this.primed=true;return result;
 }
}
export function createFootballAudio({voice=false,crowd=false,volume=.3,voiceVolume=.85}={}){
 let ctx=null,gain=null,source=null,ready=false,speaking=null;
 const synth=globalThis.speechSynthesis;
 function unlock(){
  if(crowd&&!ctx){try{const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;ctx=new Audio();const size=ctx.sampleRate*4,buf=ctx.createBuffer(1,size,ctx.sampleRate),d=buf.getChannelData(0);let state=0;for(let i=0;i<size;i++){state=(state+0.025*(Math.random()*2-1))/1.025;d[i]=state*3.5}source=ctx.createBufferSource();source.buffer=buf;source.loop=true;const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=750;filter.Q.value=.35;gain=ctx.createGain();gain.gain.value=0;source.connect(filter).connect(gain).connect(ctx.destination);source.start()}catch{}}
  ctx?.resume().catch(()=>{});ready=true;
 }
 function phase(active){if(ctx&&gain)gain.gain.setTargetAtTime(active?volume*.25:0,ctx.currentTime,.6);if(!active&&speaking){synth?.cancel();speaking=null}}
 function announce(text,major=false){
  if(!ready)return;
  if(major&&ctx&&gain){gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setTargetAtTime(volume*.55,ctx.currentTime,.2);gain.gain.setTargetAtTime(volume*.25,ctx.currentTime+1.4,.6)}
  if(!voice||!synth||!text||!globalThis.SpeechSynthesisUtterance)return;
  // Never queue stale commentary behind a newer play.
  synth.cancel();try{const u=new SpeechSynthesisUtterance(text.slice(0,340));u.lang='en-US';u.rate=1.06;u.pitch=1;u.volume=voiceVolume;const v=synth.getVoices().find(v=>v.lang==='en-US');if(v)u.voice=v;speaking=u;u.onend=()=>{if(speaking===u)speaking=null};synth.speak(u)}catch{}
 }
 function stop(){synth?.cancel();try{source?.stop();ctx?.close()}catch{}}
 return {unlock,phase,announce,stop,get ready(){return ready}};
}
