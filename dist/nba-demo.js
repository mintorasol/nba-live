// Synthetic demonstration only. This module is never called by real-game routes.
export function nbaDynamicDemo(recorded){
 const seed=structuredClone(recorded),cc=seed.header.competitions[0];
 const away=cc.competitors.find(t=>t.homeAway==='away'),home=cc.competitors.find(t=>t.homeAway==='home');
 const group=seed.boxscore.players.find(t=>String(t.team.id)===String(away.team.id)).statistics[0];
 const row=group.athletes.find(r=>r.active&&!r.didNotPlay)||group.athletes.find(r=>!r.didNotPlay);
 const labels=group.labels||group.names,athlete=row.athlete;
 const base=[{id:'nba-demo-start',type:{text:'Demo starts'},text:'Simulated fourth-quarter demonstration',awayScore:90,homeScore:96,period:{number:4},clock:{displayValue:'4:58'},scoringPlay:false}];
 let score=90,points=24,history=base;
 function frame(time,clock,timeout=false){
  const d=structuredClone(seed),c=d.header.competitions[0];
  const a=c.competitors.find(t=>t.homeAway==='away'),b=c.competitors.find(t=>t.homeAway==='home');
  a.score=String(score);b.score='96';
  a.linescores=[30,30,30,score-90].map(value=>({value,displayValue:String(value)}));
  b.linescores=[30,30,30,6].map(value=>({value,displayValue:String(value)}));
  c.status={period:4,displayPeriod:'4th',displayClock:clock,type:{state:'in',name:timeout?'STATUS_TIMEOUT':'STATUS_IN_PROGRESS',description:timeout?'Timeout':'In Progress',completed:false}};
  d.plays=structuredClone(history);d.scoringPlays=d.plays.filter(p=>p.scoringPlay);
  const g=d.boxscore.players.find(t=>String(t.team.id)===String(away.team.id)).statistics[0],r=g.athletes.find(t=>String(t.athlete.id)===String(athlete.id));
  const set=(label,value)=>{const j=labels.indexOf(label);if(j>=0)r.stats[j]=String(value)};
  set('PTS',points);set('REB',7);set('AST',8);set('STL',1);set('BLK',0);
  return {time,data:d};
 }
 const frames=[frame(0,'4:58')];
 function shot(time,clock,pts,x,y){
  score+=pts;points+=pts;
  const p={id:'nba-demo-shot-'+time,team:{id:away.team.id},participants:[{athlete:{id:athlete.id}}],type:{text:pts===3?'Jump Shot':'Layup Shot'},text:'Simulated demo: '+athlete.displayName+' makes '+(pts===3?'three-point jumper':'two-point layup'),period:{number:4},clock:{displayValue:clock},shootingPlay:true,scoringPlay:true,scoreValue:pts,coordinate:{x,y},awayScore:score,homeScore:96};
  history=[...history,p];frames.push(frame(time,clock));
 }
 shot(4000,'4:42',3,6,30);
 shot(12000,'4:15',3,25,30);
 shot(28000,'3:47',2,24,8);
 shot(36000,'3:21',2,32,10);
 history=[...history,{id:'nba-demo-timeout',type:{text:'Full Timeout'},text:'Simulated timeout',period:{number:4},clock:{displayValue:'3:13'},awayScore:score,homeScore:96,scoringPlay:false}];
 frames.push(frame(47000,'3:13',true));
 return frames;
}
