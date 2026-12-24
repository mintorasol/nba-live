// Original modular thumbnail compositions. Each independent category has a 50-item
// shuffle bag; a recipe is fixed for a preview and its 720p/1080p exports.
const W=1280,H=720, N=50;
const bags=new Map(),previous=new Map();
const STORAGE_KEY="cf-random-v17-bags";
try{
 const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
 for(const [key,n] of [["layout",50],["live",50],["vs",50],["text",50],["background",50],["position",6]]){
  const list=saved.bags?.[key],last=saved.previous?.[key];
  if(Array.isArray(list)&&new Set(list).size===list.length&&list.every(x=>Number.isInteger(x)&&x>=0&&x<n))bags.set(key,list);
  if(Number.isInteger(last)&&last>=0&&last<n)previous.set(key,last);
 }
}catch{}
function persist(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify({bags:Object.fromEntries(bags),previous:Object.fromEntries(previous)}))}catch{}}

function draw(key,n=N){
 let bag=bags.get(key);
 if(!bag?.length){
  bag=Array.from({length:n},(_,i)=>i);
  for(let i=n-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
  if(bag.at(-1)===previous.get(key)){[bag[0],bag[n-1]]=[bag[n-1],bag[0]]}
  bags.set(key,bag);
 }
 const result=bag.pop();previous.set(key,result);return result;
}
export function createRandomRecipe(){const recipe=Object.freeze({layout:draw("layout"),live:draw("live"),vs:draw("vs"),text:draw("text"),background:draw("background"),statusPosition:draw("position",6)});persist();return recipe}
export const RANDOM_VARIANTS=50;
const cl=(x,l,h)=>Math.max(l,Math.min(h,x));
function rgba(c,a){return c+a}
function mix(c,d,p){return "#"+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*(1-p)+parseInt(d.slice(i,i+2),16)*p).toString(16).padStart(2,"0")).join("")}
function rect(ctx,x,y,w,h,r,fill,stroke=null,lw=2){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function poly(ctx,points,fill,stroke=null,lw=2){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function line(ctx,x,y,x2,y2,c,lw){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.stroke()}
function cover(ctx,im,x,y,w,h){if(!im)return;const z=Math.max(w/im.naturalWidth,h/im.naturalHeight);ctx.drawImage(im,x+(w-im.naturalWidth*z)/2,y+(h-im.naturalHeight*z)/2,im.naturalWidth*z,im.naturalHeight*z)}
function contain(ctx,im,x,y,w,h){if(!im)return;const z=Math.min(w/im.naturalWidth,h/im.naturalHeight);ctx.drawImage(im,x+(w-im.naturalWidth*z)/2,y+(h-im.naturalHeight*z)/2,im.naturalWidth*z,im.naturalHeight*z)}
function text(ctx,t,x,y,w,px,{fill="#fff",stroke=null,weight=700,font="ThumbSport",italic=false,stretch=1,shadow=false}={}){
 ctx.save();ctx.translate(x,y);ctx.scale(stretch,1);ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineJoin="round";
 const fontAt=n=>(italic?"italic ":"")+weight+" "+n+"px "+font+", Arial, sans-serif";
 ctx.font=fontAt(px);while(ctx.measureText(t).width*stretch>w&&px>15){ctx.font=fontAt(--px)}
 if(shadow){ctx.shadowColor="#040713";ctx.shadowBlur=9;ctx.shadowOffsetY=4}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=Math.max(2,px*.09);ctx.strokeText(t,0,0)}
 ctx.fillStyle=fill;ctx.fillText(t,0,0,w/stretch);ctx.restore();
}
// Slots: logo x/y/size; text x/y/width/height. All fit the body, with
// independent status & league-logo bands above/below it.
const L=[
 [[302,301,332,302,545,530,118],[978,301,332,978,545,530,118],[640,337,102]],
 [[300,245,260,302,460,520,124],[980,384,282,980,570,520,98],[640,337,100]],
 [[300,386,310,300,166,510,120],[980,386,310,980,166,510,120],[640,373,103]],
 [[280,328,308,280,560,450,104],[1000,328,308,1000,560,450,104],[640,329,105]],
 [[390,292,290,277,524,470,119],[890,292,290,1003,524,470,119],[640,449,92]],
 [[244,226,190,740,226,710,142],[1036,494,190,540,494,710,142],[640,360,82]],
 [[1010,228,185,532,228,670,136],[272,493,185,750,493,670,136],[640,360,80]],
 [[242,335,245,243,545,425,114],[1038,335,245,1037,545,425,114],[640,201,112]],
 [[325,375,276,325,160,540,104],[955,250,276,955,531,540,115],[640,350,85]],
 [[310,268,290,310,485,500,124],[970,268,290,970,485,500,124],[640,570,82]]
];
export function layoutFor(index){
 const family=Math.floor(index/5),v=index%5,base=L[family],delta=[0,-18,18,-12,12][v],scale=[1,.91,.96,1.02,.88][v];
 const slots=base.slice(0,2).map((s,i)=>[s[0]+(i?delta:-delta),s[1]+[0,8,-8,10,-10][v],s[2]*scale,s[3],s[4]+[0,0,6,-6,0][v],s[5],s[6]]);
 return {family,slots,vs:[base[2][0]+[0,-12,12,-8,8][v],base[2][1]+[0,-10,10,5,-5][v],base[2][2]]}
}
function background(ctx,r,assets,ca,cb){
 const f=Math.floor(r/5),v=r%5;
 const a=mix(ca,"#071321",.34),b=mix(cb,"#071321",.34),light=f===7||f===8;
 ctx.fillStyle=light?"#dfe8ed":"#071321";ctx.fillRect(0,0,W,H);
 const grad=ctx.createLinearGradient(0,v*80,W,H-v*80);grad.addColorStop(0,light?mix(ca,"#ffffff",.64):a);grad.addColorStop(.49,light?"#e6edf1":"#101a29");grad.addColorStop(1,light?mix(cb,"#ffffff",.64):b);ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 if([0,1,2,3,5,9].includes(f)){
  if(f===1||f===5){ctx.save();ctx.globalAlpha=f===5?.65:.50;cover(ctx,assets.illustrativeArena||assets.arena,0,0,W,H);ctx.restore()}
  else{
   const cut=[640,720,560,805,475][v];
   for(let i=0;i<2;i++){
    ctx.save();const pts=i?[[cut,0],[W,0],[W,H],[f===2?cut-170:cut,H]]:[[0,0],[cut,0],[f===2?cut-170:cut,H],[0,H]];
    poly(ctx,pts);ctx.clip();ctx.globalAlpha=f===3?.48:.62;cover(ctx,i?assets.cityB:assets.cityA,i?cut-140:0,0,i?W-cut+140:cut+100,H);ctx.restore();
   }
  }
  let overlay=ctx.createLinearGradient(0,0,W,H);overlay.addColorStop(0,rgba(a,"82"));overlay.addColorStop(.5,"#07101b73");overlay.addColorStop(1,rgba(b,"82"));ctx.fillStyle=overlay;ctx.fillRect(0,0,W,H)
 }
 if(f===2||f===4||f===9){
  const off=v*32;
  for(let i=-1;i<3;i++){const x=420+i*200+off;poly(ctx,[[x,0],[x+44,0],[x-185,H],[x-229,H]],rgba(i%2?cb:ca,"46"))}
 }else if(f===3||f===6){
  for(let i=0;i<10;i++){const radius=130+i*57+v*9;ctx.beginPath();ctx.arc(f===3?640:W/2,360,radius,0,Math.PI*2);ctx.strokeStyle=i%2?rgba(cb,"33"):rgba(ca,"33");ctx.lineWidth=i%3===0?3:1;ctx.stroke()}
 }else if(f===7){
  for(let i=0;i<8;i++)line(ctx,0,80+i*85+v*10,W,80+i*85-v*10,"#ffffff70",2)
 }else if(f===8){
  poly(ctx,[[0,0],[490+v*36,0],[150,H],[0,H]],rgba(ca,"54"));poly(ctx,[[W,0],[790-v*36,0],[1130,H],[W,H]],rgba(cb,"54"))
 }else if(f===5){
  for(let i=0;i<8;i++)line(ctx,640,290,90+i*160,H,"#ffffff27",3)
 }
 let shade=ctx.createLinearGradient(0,0,0,H);shade.addColorStop(0,light?"#ffffff2e":"#020714a0");shade.addColorStop(.2,"#00000000");shade.addColorStop(.78,"#00000000");shade.addColorStop(1,light?"#ffffff6d":"#020714af");ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
 ctx.fillStyle=ca;ctx.fillRect(0,0,W/2,6+v*2);ctx.fillStyle=cb;ctx.fillRect(W/2,0,W/2,6+v*2);
 return light;
}
function teamMark(ctx,im,t,slot,c,code,light,family){
 const [x,y,s]=slot,trans=mix(c,"#ffffff",.24);
 ctx.save();
 if([3,4,7].includes(family)){rect(ctx,x-s*.57,y-s*.57,s*1.14,s*1.14,family===7?32:s*.55,light?"#ffffffcf":"#07101dc7",rgba(trans,"c9"),4)}
 else {const g=ctx.createRadialGradient(x,y,10,x,y,s*.65);g.addColorStop(0,light?"#ffffffd9":"#0a1424d9");g.addColorStop(1,light?"#ffffff00":"#07111a00");ctx.fillStyle=g;ctx.fillRect(x-s*.66,y-s*.66,s*1.32,s*1.32)}
 ctx.shadowColor=light?"#34425689":"#000c";ctx.shadowBlur=15;ctx.shadowOffsetY=5;
 if(im)contain(ctx,im,x-s/2,y-s/2,s,s);else {rect(ctx,x-s*.43,y-s*.43,s*.86,s*.86,24,c);text(ctx,code(t),x,y,s*.71,s*.33,{stroke:"#07101c"})}
 ctx.restore()
}
function teamText(ctx,t,slot,c,r,helpers,light){
 const [, , ,x,y,w,h]=slot, f=Math.floor(r/5),v=r%5;
 let first=helpers.city(t).trim().toUpperCase(),name=helpers.short(t).toUpperCase();
 if(!name)name=helpers.code(t);
 if(!first||name.includes(first)||first===name)first="";
 const single=!first,pad=12,ink=light?"#132239":"#fff",edge=light?"#ffffff":"#101725";
 const options={font:["ThumbSport","ThumbInter","Arial","ThumbSport","ThumbInter","Arial","ThumbSport","ThumbInter","Arial","ThumbSport"][f],italic:[0,2,4,5,8].includes(f),weight:[2,5,8].includes(f)?900:700,stretch:[1,.96,1.08,.90,1.14][v],fill:ink,shadow:!light,stroke:[0,4,6,9].includes(f)?edge:null};
 if(f===1||f===5||f===7){rect(ctx,x-w/2,y-h/2,w,h,f===7?0:12,light?"#ffffffea":"#071220e8",rgba(mix(c,"#ffffff",.35),"df"),3);ctx.fillStyle=c;ctx.fillRect(x-w/2,y+h/2-7,w,7)}
 else if(f===3||f===8){rect(ctx,x-w/2,y-h/2,w,h,6,mix(c,"#071321",.36));options.fill="#fff";options.stroke=null;line(ctx,x-w/2+12,y+h/2-8,x+w/2-12,y+h/2-8,mix(c,"#ffffff",.5),3)}
 else if(f===2||f===6){line(ctx,x-w*.31,y+h/2-4,x+w*.31,y+h/2-4,light?c:mix(c,"#ffffff",.32),4)}
 const mainPx=Math.min([78,66,72,70,82][v],h*(single?.74:.59));
 if(first)text(ctx,first,x,y-h*.28,w-pad*2,Math.min(h*.25,31+v*2),{...options,font:"ThumbInter",italic:false,stroke:null,fill:options.fill,stretch:1});
 text(ctx,name,x,y+(single?0:h*.14),w-pad*2,mainPx,options);
}
function emblem(ctx,x,y,w,h,type,fill,stroke){
 const l=x-w/2,r=x+w/2,t=y-h/2,b=y+h/2;
 switch(type){
  case 0:rect(ctx,l,t,w,h,12,fill,stroke,3);break;
  case 1:rect(ctx,l,t,w,h,h/2,fill,stroke,3);break;
  case 2:poly(ctx,[[x,t],[r,y],[x,b],[l,y]],fill,stroke,3);break;
  case 3:poly(ctx,[[l+w*.16,t],[r,t],[r-w*.16,b],[l,b]],fill,stroke,3);break;
  case 4:ctx.beginPath();ctx.ellipse(x,y,w/2,h/2,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();break;
  case 5:poly(ctx,[[l+w*.13,t],[r-w*.13,t],[r,y],[r-w*.13,b],[l+w*.13,b],[l,y]],fill,stroke,3);break;
  case 6:poly(ctx,[[l,t],[r,t],[r,b-h*.2],[x,b],[l,b-h*.2]],fill,stroke,3);break;
  case 7:rect(ctx,l,t,w,h,2,fill,stroke,3);line(ctx,l+8,t+8,r-8,t+8,stroke,2);break;
  case 8:line(ctx,l,y-h*.36,r,y-h*.36,stroke,5);line(ctx,l,y+h*.36,r,y+h*.36,stroke,5);break;
  case 9:poly(ctx,[[l+w*.1,t],[r,t],[r-w*.09,y],[r,b],[l,b],[l+w*.09,y]],fill,stroke,3);break;
 }
}
function vsMark(ctx,slot,r,ca,cb,light){
 const [x,y,s]=slot,f=Math.floor(r/5),v=r%5,w=s*[1.08,1.22,.97,1.12,1.0][v],h=s*[.8,.88,.99,.72,.9][v],fg=["#fff","#fff","#fff","#172235","#fff"][v],bg=["#081522",mix(ca,"#071321",.35),mix(cb,"#071321",.35),"#fff","#172538"][v];
 ctx.save();ctx.shadowColor="#0009";ctx.shadowBlur=8;
 emblem(ctx,x,y,w,h,f,bg,light?"#172538":mix(v%2?ca:cb,"#ffffff",.64));ctx.restore();
 text(ctx,"VS",x,y,w*(f===2?.56:.75),h*.60,{font:v%2?"ThumbInter":"ThumbSport",italic:v%2===0,fill:f===8?(light?"#132239":"#fff"):fg,shadow:f===8&&!light});
}
function status(ctx,r,pos,meta,light){
 const f=Math.floor(r/5),v=r%5,label=meta.final?"FINAL":"LIVE",w=(meta.final?192:163)+v*12,h=48+v*5;
 const x=[24+w/2, W-24-w/2, 340, W-340, 24+w/2,W-24-w/2][pos],y=pos>=4?665:57;
 const palettes=meta.final?["#263747","#34475b","#122839","#fff","#203447"]:["#c91a36","#a71127","#e52a42","#fff","#941226"],bg=palettes[v],fg=v===3?(meta.final?"#23384b":"#b5122d"):"#fff";
 ctx.save();ctx.shadowColor="#0008";ctx.shadowBlur=5;emblem(ctx,x,y,w,h,f,bg,light?"#1a2837":v===3?"#b5122d":"#ffffffc9");ctx.restore();
 const dot=!meta.final&&[0,1,3,5,7,9].includes(f);
 if(dot){ctx.beginPath();ctx.arc(x-w*.30,y,7+v*.4,0,Math.PI*2);ctx.fillStyle=fg;ctx.fill()}
 text(ctx,label,x+(dot?10:0),y,w*(f===2?.56:dot?.65:.82),h*.65,{font:v%2?"ThumbSport":"ThumbInter",fill:f===8?(light?"#b5122d":"#fff"):fg,italic:f%2===1});
}
export function renderRandomThumbnail(canvas,model,assets,size,recipe,helpers){
 const ctx=canvas.getContext("2d"),{a,b,meta}=model,[ca,cb]=helpers.colors(a,b),r=recipe||createRandomRecipe();
 canvas.width=size.width;canvas.height=size.height;ctx.setTransform(size.scale,0,0,size.scale,0,0);ctx.imageSmoothingQuality="high";
 const light=background(ctx,r.background,assets,ca,cb),layout=layoutFor(r.layout);
 const code=t=>helpers.code(t,meta.league);
 for(const [i,t,c,im] of [[0,a,ca,assets.la],[1,b,cb,assets.lb]]){teamMark(ctx,im,t,layout.slots[i],c,code,light,layout.family);teamText(ctx,t,layout.slots[i],c,r.text,{...helpers,code},light)}
 vsMark(ctx,layout.vs,r.vs,ca,cb,light);
 const ly=r.statusPosition>=4?55:665,sz=[76,62,82,68,72][r.layout%5];
 rect(ctx,640-sz/2-6,ly-sz/2-6,sz+12,sz+12,10,"#ffffffef","#ffffff8f",1);
 if(assets.leagueMark)contain(ctx,assets.leagueMark,640-sz/2,ly-sz/2,sz,sz);else text(ctx,meta.label||"NBA",640,ly,sz,25,{font:"ThumbInter",fill:"#19324e"});
 status(ctx,r.live,r.statusPosition,meta,light);
}
