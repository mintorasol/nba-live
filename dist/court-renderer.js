import {reducedMotion} from './broadcast-motion.js?v=3.9';
/* Flagged Out • independent, camera-projected half/full court geometry.
   All event markers are reported coordinates, not simulated player tracking. */
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function recentCourtShots(history,awayId,limit=24){
 return (Array.isArray(history)?history:[]).slice(-limit).flatMap((s,i,arr)=>{
  const x=s.coordinate?.x,y=s.coordinate?.y;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>50||y<0||y>47)return [];
  return [{x:clamp(String(s.team?.id)===String(awayId)?y:94-y,0,94),y:x,made:!!s.scoringPlay,latest:i===arr.length-1}];
 });
}
// A schematic shot trace, not a measured ball trajectory. Without a valid
// reported location, only the confirmed scoring badge may be shown.
export function reportedBasketEvent(play,awayId,homeId,key){
 if(!play||!key||(!play.shootingPlay&&!play.scoringPlay))return null;
 const id=String(play.team?.id??'');if(!id||![String(awayId),String(homeId)].includes(id))return null;
 const away=id===String(awayId),x=play.coordinate?.x,y=play.coordinate?.y,located=play.shootingPlay===true&&Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=50&&y>=0&&y<=47;
 const pts=Number(play.scoreValue),points=play.scoringPlay&&[1,2,3].includes(pts)?pts:null;
 if(!located&&!points)return null;
 return {key:String(key),start:located?{x:away?y:94-y,y:x}:null,end:{x:away?5.4:88.6,y:25,z:10},made:play.scoringPlay===true,points};
}
export function courtProjection(w,h,camera="sideline"){
 // Court is regulation-proportioned in model space (94 x 50). Camera views the
 // floor from a high sideline; the horizon and z height are real projection axes.
 const P=(x,y,z=0)=>{
  const depth=y/50;
  const [near,far,top,span,zScale,zDepth]=camera==="overhead"?[.97,.97,.12,.75,.005,.001]:camera==="high"?[.88,.99,.15,.75,.010,.002]:[.77,.99,.20,.70,.017,.0035];
  const scale=near+(far-near)*depth;return [w*(.5+(x-47)/104*scale),h*(top+span*depth-z*(zScale+zDepth*depth))];
 };
 return P;
}
function rgb(c){
 const v=String(c||'').replace('#','');
 return /^[0-9a-f]{6}$/i.test(v)?[parseInt(v.slice(0,2),16),parseInt(v.slice(2,4),16),parseInt(v.slice(4,6),16)]:[52,88,123];
}
function mix(c,d,t){const a=rgb(c),b=rgb(d);return 'rgb('+a.map((v,i)=>Math.round(v*(1-t)+b[i]*t)).join(',')+')'}
const logos=new Map(),mounted=new WeakMap();
function loadLogo(url,redraw){if(!url)return null;let entry=logos.get(url);if(!entry){const im=new Image();entry={im,ready:false,cbs:[]};logos.set(url,entry);im.onload=()=>{entry.ready=true;entry.cbs.splice(0).forEach(fn=>fn())};im.onerror=()=>{entry.cbs=[]};im.src=url;}if(entry.ready)return entry.im;if(!entry.cbs.includes(redraw))entry.cbs.push(redraw);return null;}
export function drawCourt(canvas,model,redraw){
 const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),dpr=Math.min(1.65,window.devicePixelRatio||1);
 if(w<20||h<20)return;
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 const g=canvas.getContext('2d');if(!g)return;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 const P=courtProjection(w,h,model.camera),u=Math.min(w/1050,h/320),a=model.a||'#29486a',b=model.b||'#785aa4';
 const path=(pts,closed=true)=>{g.beginPath();pts.forEach((q,i)=>{const p=P(...q);if(i)g.lineTo(...p);else g.moveTo(...p)});if(closed)g.closePath()};
 const poly=(pts,fill,stroke,width=1)=>{path(pts);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}};
 const line=(pts,stroke,width=1)=>{path(pts,false);g.strokeStyle=stroke;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke()};
 const rect3=(x0,y0,x1,y1,z=0)=>[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];
 const ellipse=(x,y,rx,ry,z=0,lo=0,hi=2*Math.PI,n=60)=>Array.from({length:n+1},(_,i)=>{const t=lo+(hi-lo)*i/n;return [x+rx*Math.cos(t),y+ry*Math.sin(t),z]});
 const ring=(x,y,rx,ry,z,stroke,width,lo=0,hi=2*Math.PI)=>line(ellipse(x,y,rx,ry,z,lo,hi),stroke,width);
 // Raised maple surface, deep apron and shaded front-facing structure.
 g.save();g.shadowColor='#020711bb';g.shadowBlur=16*u;g.shadowOffsetY=8*u;
 poly(rect3(-4,-3,98,53,-1.0), '#09151f');g.restore();
 const border=mix(b,'111827',.20),borderLight=mix(b,'e0e8f1',.10);
 poly([[-4,53,0],[98,53,0],[98,53,-1.7],[-4,53,-1.7]],mix(b,'091220',.55));
 poly([[-4,-3,0],[-4,53,0],[-4,53,-1.7],[-4,-3,-1.7]],'#101c2a');
 poly(rect3(-4,-3,98,53),border, '#152736',1.8*u);
 poly(rect3(-.12,-.12,94.12,50.12),'#dcb57b');
 // Individual alternating maple planks are clipped to a flat projected surface.
 g.save();path(rect3(0,0,94,50));g.clip();
 let seed=91;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let row=0;row<25;row++){
  const y0=row*2;let x0=-random()*7;
  while(x0<94){const len=6+random()*9,delta=Math.round(random()*24-12),tone='rgb('+[221+delta,184+delta,128+delta].join(',')+')';
   poly(rect3(x0,y0,x0+len,y0+2),tone);
   line([[x0,y0],[x0+len,y0]],'#724e3027',.40*u);
   line([[x0,y0],[x0,y0+2]],'#6a452a38',.45*u);
   x0+=len;
  }
 }
 const gloss=g.createLinearGradient(0,h*.22,0,h*.92);gloss.addColorStop(0,'#fff6db28');gloss.addColorStop(.47,'#fff4da45');gloss.addColorStop(1,'#a26a2530');
 g.fillStyle=gloss;g.fillRect(0,0,w,h);g.restore();
 // Paint and court lines; both keys belong to the home-court motif.
 const key=mix(b,'172035',.15),ink='#fff9ed',lw=Math.max(1.45,2.35*u);
 for(const dir of [1,-1]){const X=x=>dir===1?x:94-x;
  const low=model.college?19:17,high=50-low;
  poly([[X(0),low],[X(19),low],[X(19),high],[X(0),high]],key,ink,lw);
  // Three point arc transitions to the two straight corner segments.
  const basket=5.25,R=(model.college||model.wnba)?22+1.75/12:23.75,corner=(model.college||model.wnba)?21+7.875/12:22,cut=Math.asin(corner/R);
  const arc=Array.from({length:75},(_,i)=>{const t=-cut+2*cut*i/74;return [X(basket+R*Math.cos(t)),25+R*Math.sin(t)]});
  line([[X(0),25-corner],...arc,[X(0),25+corner]],ink,lw);
  ring(X(19),25,6,6,0,ink,lw,-Math.PI/2,Math.PI/2);
  // Full free-throw circle is intentionally visible.
  ring(X(19),25,6,6,0,ink,Math.max(1,1.6*u),Math.PI/2,Math.PI*1.5);
  ring(X(5.25),25,4,4,0,ink,Math.max(1,1.65*u),dir===1?-Math.PI/2:Math.PI/2,dir===1?Math.PI/2:Math.PI*1.5);
  for(const yy of [low-.8,high+.8])for(const xx of [7,10,13,16])line([[X(xx),yy],[X(xx),yy+(yy<25?-.65:.65)]],ink,lw);
 }
 poly(rect3(0,0,94,50),null,ink,lw);
 line([[47,0],[47,50]],ink,lw);ring(47,25,6,6,0,ink,lw);
 // Team center logo on the wood. If image unavailable, use the reported team code.
 const center=P(47,25),radius=Math.min(w*.088,h*.27),im=loadLogo(model.logo,redraw);
 g.save();g.translate(...center);g.scale(1,.68);if(im){const ratio=im.naturalWidth/im.naturalHeight||1,iw=radius*2,ih=iw/ratio;g.globalAlpha=.96;g.drawImage(im,-iw/2,-ih/2,iw,ih)}
 else {g.fillStyle='#243042';g.font='900 '+Math.max(14,24*u)+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(model.home||'',0,0)}
 g.restore();
 // Courtside LED trim and team name marks, with visible slab edges.
 const led=(x0,x1,y,z,caption)=>{poly([[x0,y,z],[x1,y,z],[x1,y,z-.8],[x0,y,z-.8]],borderLight,'#eff2f14f',Math.max(.7,u));const pt=P((x0+x1)/2,y,z-.36);g.fillStyle='#fff';g.font='900 '+Math.max(9,11*u)+'px Arial';g.textAlign='center';g.fillText(caption,pt[0],pt[1]+3*u)};
 led(10,84,53,-.15,(model.homeName||model.home||'HOME COURT').toUpperCase());
 // Reported recent locations. Older shots are subdued; latest is a strong ring.
 for(const shot of model.shots||[]){const [x,y]=P(shot.x,shot.y,.045),r=Math.max(2.5,(shot.latest?5.7:3.0)*u),fill=shot.made?'#10a35f':'#e64044';
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=fill;g.globalAlpha=shot.latest?1:.84;g.fill();g.globalAlpha=1;g.strokeStyle='#fff';g.lineWidth=Math.max(1.0,1.3*u);g.stroke();
  if(shot.latest){g.beginPath();g.arc(x,y,r+3*u,0,2*Math.PI);g.strokeStyle='#fff8df';g.lineWidth=Math.max(1.7,2.4*u);g.stroke();}
 }
 // Both baskets are complete upright assemblies: base, stanchion, steel arm,
 // glass backboard, target square, orange rim and individual net threads.
 for(const dir of [1,-1]){const X=x=>dir===1?x:94-x,xx=(x,y,z)=>[X(x),y,z];
  // soft physical shadow on parquet
  g.save();g.globalAlpha=.25;poly(ellipse(X(1.6),28,4.5,3.0,0),'#382b21');g.restore();
  // weighted padded base and thick navy support with light steel reflections
  poly([xx(-3.8,21.2,0),xx(-.6,21.2,0),xx(-.6,28.8,0),xx(-3.8,28.8,0)],'#192638','#d4e1e8',1.4*u);
  poly([xx(-3.8,21.2,0),xx(-.6,21.2,0),xx(-.6,21.2,2.3),xx(-3.8,21.2,2.3)],'#213952','#a7bdc9',1.0*u);
  poly([xx(-3.8,21.2,2.3),xx(-.6,21.2,2.3),xx(-.6,28.8,2.3),xx(-3.8,28.8,2.3)],mix(b,'15283c',.33),'#8fa0b8',1.1*u);
  const beam=[xx(-2.4,25,1.3),xx(-2.0,25,7.5),xx(3.25,25,12)];
  line(beam,'#081322',Math.max(5,10*u));line(beam,'#9bacbd',Math.max(3,6*u));line(beam,'#eef5f8',Math.max(1,1.4*u));
  const bx=3.9, board=[xx(bx,20.6,9.45),xx(bx,29.4,9.45),xx(bx,29.4,14.7),xx(bx,20.6,14.7)];
  // glass panel with explicit metal border and white center target
  poly(board,'#c5eaffb8','#213b50',Math.max(2.6,3.7*u));poly(board,null,'#f5faff',Math.max(1.3,1.9*u));
  line([xx(bx,20.6,9.45),xx(bx,29.4,9.45)],'#0a203a',Math.max(3.5,5*u));
  poly([xx(bx,23.3,10.15),xx(bx,26.7,10.15),xx(bx,26.7,11.8),xx(bx,23.3,11.8)],null,'#ffffff',Math.max(1.1,1.65*u));
  const cx=X(5.4),cy=25,rz=10;
  // 16 tapered crossed net cords, shown beneath the orange rim.
  for(let i=0;i<16;i++){const t=2*Math.PI*i/16,n=t+.22;line([[cx+1.17*Math.cos(t),cy+1.17*Math.sin(t),rz],[cx+.70*Math.cos(n),cy+.70*Math.sin(n),rz-2.6]],'#ffffffe6',Math.max(.85,1.25*u));line([[cx+1.17*Math.cos(t),cy+1.17*Math.sin(t),rz],[cx+.70*Math.cos(t-.22),cy+.70*Math.sin(t-.22),rz-2.6]],'#f2f7fba8',Math.max(.75,1.0*u))}
  ring(cx,cy,.70,.70,rz-2.6,'#f9faff',Math.max(.7,1.0*u));ring(cx,cy,1.20,1.20,rz,'#72290c',Math.max(2.5,4.0*u));ring(cx,cy,1.20,1.20,rz,'#ff7c28',Math.max(1.6,2.7*u));
  line([xx(bx,25,rz),xx(4.45,25,rz)],'#f37927',Math.max(1.7,2.6*u));
 }
}
// The latest located shot survives rebounds, fouls and other non-shot plays.
// A newer unlocated shot must not fabricate a travel path.
export function latestLocatedBasketEvent(history,awayId,homeId,keyFor){
 for(let i=(history?.length||0)-1;i>=0;i--){
  const shot=history[i],event=reportedBasketEvent(shot,awayId,homeId,keyFor(shot));
  if(event?.start)return event;
 }
 return null;
}
export const TRACE_LIFETIME_MS=3500;
export const TRACE_PASSES=3;
export const TRACE_PASS_MS=TRACE_LIFETIME_MS/TRACE_PASSES;
export function validCourtPosition(p){
 const {x,y}=p?.coordinate||{};
 return Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=50&&y>=0&&y<=47;
}
// A newer shot with a location supersedes the old one, including a miss.
// A location-only event gets a point marker, never an invented ball path.
export function selectCourtTrace(history,mode,awayId,homeId,keyFor){
 const rows=Array.isArray(history)?history:[];
 if(mode==='off')return null;
 for(let i=rows.length-1;i>=0;i--){
  const p=rows[i],id=String(p?.team?.id??''),key=keyFor(p);
  if(!key||![String(awayId),String(homeId)].includes(id)||!validCourtPosition(p))continue;
  if(p.shootingPlay===true){
   const shot=reportedBasketEvent(p,awayId,homeId,key);
   if(shot?.start)return mode==='made'&&!shot.made?null:{...shot,kind:'shot',teamId:id};
  }
  else if(mode==='locations'){
   const {x,y}=p.coordinate;
   // A rebound shares the attacking end of the preceding located shot;
   // other locations are schematic and use the reported team's end.
   let side=id;
   if(/rebound/i.test(p.type?.text||p.text||'')){
    const prior=rows.slice(0,i).findLast(z=>z.shootingPlay===true&&validCourtPosition(z)&&[String(awayId),String(homeId)].includes(String(z.team?.id)));
    if(prior)side=String(prior.team.id)
   }
   return {key:String(key),kind:'location',teamId:id,location:{x:side===String(awayId)?y:94-y,y:x}};
  }
 }
 return null;
}
// Three directional sweeps: draw from the reported shot origin to the basket,
// briefly hold, then fade completely before the next sweep. No global pulsing.
export function shotTrailFrame(elapsed,reduced=false){
 const visible=elapsed>=0&&elapsed<TRACE_LIFETIME_MS;
 if(!visible)return {progress:1,moving:false,visible:false,opacity:0};
 if(reduced)return {progress:1,moving:false,visible:true,opacity:1};
 const cycle=elapsed%TRACE_PASS_MS,t=cycle/TRACE_PASS_MS,draw=.72,hold=.85;
 return {progress:clamp(t/draw,0,1),moving:t<draw,visible,opacity:t<=hold?1:clamp((1-t)/(1-hold),0,1)};
}
export function shotArcPoint(event,t){
 const s=event.start,e=event.end,d=Math.hypot(s.x-e.x,s.y-e.y);
 const height=clamp(d*.23+3,5,13);
 const x=s.x+(e.x-s.x)*t,y=s.y+(e.y-s.y)*t;
 const z=.25+(e.z-.25)*t+4*height*t*(1-t),depth=y/50,maxZ=(.20+.70*depth-.045)/(.017+.0035*depth);
 return [x,y,Math.min(z,maxZ)];
}
// Frame the actual reported origin and the illustrated arc/basket in normalized
// canvas coordinates. Preserve both endpoints rather than simply zooming center.
export function shotCameraFrame(event,camera="sideline"){
 if(!event?.start||!event.end)return null;
 const P=courtProjection(1,1,camera),pts=Array.from({length:41},(_,i)=>P(...shotArcPoint(event,i/40)));
 pts.push(P(event.start.x,event.start.y,0),P(event.end.x,event.end.y,0));
 const bounds=[0,1].map(axis=>[Math.min(...pts.map(p=>p[axis])),Math.max(...pts.map(p=>p[axis]))]);
 const margin=.025;
 const scale=Math.max(1,Math.min(1.52,...bounds.map(([lo,hi])=>(1-2*margin)/Math.max(.001,hi-lo))));
 const shifts=bounds.map(([lo,hi])=>{
  const min=margin-.5-scale*(lo-.5),max=.5-margin-scale*(hi-.5),room=(scale-1)/2;
  const low=Math.max(min,-room),high=Math.min(max,room);
  return low<=high?clamp((.5-(lo+hi)/2)*scale,low,high):clamp((.5-(lo+hi)/2)*scale,-room,room);
 });
 return {scale,tx:shifts[0],ty:shifts[1]};
}
function traceFrame(host,state,now){
 state.traceRaf=0;
 const overlay=host.querySelector('.court-trace');if(!overlay||!host.isConnected)return;
 const event=state.traceEvent,score=state.scoreEvent,elapsed=now-state.traceStarted,scoreElapsed=now-state.scoreStarted;
 const w=overlay.clientWidth,h=overlay.clientHeight,dpr=Math.min(1.65,window.devicePixelRatio||1);
 if(!w||!h)return;
 const dw=Math.round(w*dpr),dh=Math.round(h*dpr);
 if(overlay.width!==dw||overlay.height!==dh){overlay.width=dw;overlay.height=dh}
 const g=overlay.getContext('2d');if(!g)return;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 const reduce=reducedMotion();
 const P=courtProjection(w,h,state.model?.camera),u=Math.min(w/1050,h/320);
 const frame=shotTrailFrame(elapsed,reduce);
 const badgeActive=!!score?.points&&scoreElapsed<TRACE_LIFETIME_MS;
 if(event?.start&&frame.visible){
  g.save();g.globalAlpha=frame.opacity;
  host.dataset.trace=event.made?'made':'attempt';host.dataset.traceSide=event.end.x<47?'left':'right';
  const point=t=>P(...shotArcPoint(event,t));
  const length=Math.max(2,Math.ceil(frame.progress*52)+1),pts=Array.from({length},(_,i)=>point(frame.progress*i/(length-1)));
  const sketch=(stroke,width)=>{g.beginPath();pts.forEach((pt,i)=>i?g.lineTo(...pt):g.moveTo(...pt));g.lineCap='round';g.lineJoin='round';g.strokeStyle=stroke;g.lineWidth=width;g.stroke()};
  // Team's primary color, with contrasting outer strokes for all jersey colors.
  if(!event.made)g.setLineDash([Math.max(5,9*u),Math.max(3,5*u)]);
  sketch('#102039',Math.max(7,11.2*u));sketch('#ffffff',Math.max(5,8*u));sketch(event.color||'#28598d',Math.max(3.5,5.4*u));g.setLineDash([]);
  if(frame.moving&&elapsed<TRACE_PASS_MS){
   const [x,y]=pts.at(-1),r=Math.max(4.5,7.4*u);
   g.save();g.translate(x,y);g.rotate(frame.progress*9);
   g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle='#ff9836';g.fill();g.strokeStyle='#152032';g.lineWidth=Math.max(1.2,1.6*u);g.stroke();
   g.beginPath();g.moveTo(-r,0);g.lineTo(r,0);g.moveTo(0,-r);g.quadraticCurveTo(-r*.65,0,0,r);g.moveTo(0,-r);g.quadraticCurveTo(r*.65,0,0,r);g.stroke();g.restore()
  }
  g.restore();
 }else if(event?.location&&frame.visible){
  host.dataset.trace='location';host.dataset.traceSide=event.location.x<47?'left':'right';
  const [x,y]=P(event.location.x,event.location.y,.1),r=Math.max(7,12*u),pulse=reduce?0:Math.sin(elapsed/175)*2.4*u;
  g.save();g.globalAlpha=frame.opacity;g.beginPath();g.arc(x,y,r+Math.max(0,pulse),0,Math.PI*2);g.fillStyle='#132138d0';g.fill();g.lineWidth=Math.max(2,3*u);g.strokeStyle='#fff';g.stroke();g.beginPath();g.arc(x,y,r*.64,0,Math.PI*2);g.fillStyle=event.color||'#28598d';g.fill();g.restore();
 }else if(badgeActive&&!score.start){host.dataset.trace='score';host.dataset.traceSide=score.end.x<47?'left':'right'}else {delete host.dataset.trace;delete host.dataset.traceSide}
 if(badgeActive&&(!event||score.key!==event.key||elapsed>=TRACE_PASS_MS*.72||reduce)){
  const end=P(score.end.x,score.end.y,score.end.z),rise=reduce?0:Math.min(10*u,Math.max(0,scoreElapsed-TRACE_PASS_MS*.72)/105);
  const badgeX=clamp(end[0]+(score.end.x<47?34:-34)*u,36*u,w-36*u),badgeY=clamp(end[1]-20*u-rise,18*u,h-20*u);
  g.save();g.globalAlpha=scoreElapsed>TRACE_LIFETIME_MS-400?clamp((TRACE_LIFETIME_MS-scoreElapsed)/400,0,1):1;g.shadowColor='#ffae28';g.shadowBlur=10*u;
  g.beginPath();g.roundRect(badgeX-25*u,badgeY-18*u,50*u,36*u,8*u);g.fillStyle='#15263b';g.fill();g.strokeStyle='#ffcc62';g.lineWidth=Math.max(1.5,2.2*u);g.stroke();g.shadowBlur=0;
  g.fillStyle='#fff3bf';g.font='900 '+Math.max(15,28*u)+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('+'+score.points,badgeX,badgeY+1*u);g.restore();
 }
 if((event&&frame.visible)||badgeActive)state.traceRaf=requestAnimationFrame(ts=>traceFrame(host,state,ts));
}
function requestTracePaint(host,state){
 if(state.traceRaf)cancelAnimationFrame(state.traceRaf);
 state.traceRaf=requestAnimationFrame(ts=>traceFrame(host,state,ts));
}
export function refreshCourt(host,model){
 const canvas=host?.querySelector('.court-base');if(!canvas)return;
 let state=mounted.get(host);
 if(!state){
  state={signature:'',model,raf:0,traceSignature:'',traceRaf:0,traceEvent:null,scoreKey:null,scoreEvent:null,traceStarted:0,scoreStarted:0};
  const paint=()=>{state.raf=0;if(host.isConnected)drawCourt(canvas,state.model,paint)};state.paint=paint;
  const ro=new ResizeObserver(()=>{if(!host.isConnected){ro.disconnect();cancelAnimationFrame(state.traceRaf);return}cancelAnimationFrame(state.raf);state.raf=requestAnimationFrame(paint);requestTracePaint(host,state)});ro.observe(host);state.ro=ro;mounted.set(host,state)
 }
 const {traceEvent,scoreEvent,...base}=model,sig=JSON.stringify(base);
 if(sig!==state.signature){state.signature=sig;state.model=base;cancelAnimationFrame(state.raf);state.raf=requestAnimationFrame(state.paint);requestTracePaint(host,state)}
 const traceSig=JSON.stringify(traceEvent||null);
 if(traceSig!==state.traceSignature){const newShot=traceEvent?.key!==state.traceEvent?.key;state.traceSignature=traceSig;state.traceEvent=traceEvent||null;if(newShot)state.traceStarted=traceEvent?.startedAt??performance.now();requestTracePaint(host,state)}
 // Badge is independent of the trail and disappears automatically.
 if(scoreEvent?.points&&scoreEvent.key!==state.scoreKey){state.scoreKey=scoreEvent.key;state.scoreEvent=scoreEvent;state.scoreStarted=performance.now();requestTracePaint(host,state)}
}
