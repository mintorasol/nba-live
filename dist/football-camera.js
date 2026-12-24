// 100 procedurally mixed camera presets. Only triggered by a newly reported
// play, score, or confirmed position change. Never simulates football action.
const AXES=[[-14,9],[-9,15],[0,20],[10,15],[14,9],[-5,23],[5,18],[-12,20],[12,20],[0,12]];
const MOTION=[
 [.028,1750,"ease-in-out"],[.055,2100,"cubic-bezier(.22,.61,.36,1)"],[.075,2600,"ease-in-out"],
 [.042,1500,"cubic-bezier(.16,1,.3,1)"],[.06,2350,"ease-in-out"],[.035,2900,"cubic-bezier(.22,.61,.36,1)"],
 [.085,2750,"ease-in-out"],[.05,1850,"cubic-bezier(.16,1,.3,1)"],[.065,3200,"ease-in-out"],[.025,2400,"cubic-bezier(.22,.61,.36,1)"]
];
let bag=[],last=-1;
export function nextCameraPreset(position=50,rng=Math.random,baseTilt=18){
 if(!bag.length){bag=Array.from({length:100},(_,i)=>i);for(let i=99;i>0;i--){const j=Math.floor(rng()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}if(bag.at(-1)===last)[bag[0],bag[99]]=[bag[99],bag[0]]}
 const id=bag.pop();last=id;
 const [yaw,tilt]=AXES[Math.floor(id/10)], [amount,duration,easing]=MOTION[id%10],target=Number.isFinite(position)?Math.min(100,Math.max(0,position)):50;
 // Slight jitter inside deliberately safe ranges, to preserve readability.
 const shift=(50-target)*.35 + (rng()-.5)*10;
 const zoom=1+amount+(rng()-.5)*.008,ms=Math.round(duration+(rng()-.5)*240);
 return {id,duration:ms,easing,keyframes:[
  {transform:`perspective(1250px) rotateX(${baseTilt}deg) rotateY(0deg) scale(1)`,offset:0},
  {transform:`perspective(1250px) translateX(${shift.toFixed(1)}px) rotateX(${tilt}deg) rotateY(${yaw}deg) scale(${zoom.toFixed(3)})`,offset:.44},
  {transform:`perspective(1250px) translateX(${(shift*.7).toFixed(1)}px) rotateX(${tilt+2}deg) rotateY(${yaw*.7}deg) scale(${(1+amount*.75).toFixed(3)})`,offset:.68},
  {transform:`perspective(1250px) rotateX(${baseTilt}deg) rotateY(0deg) scale(1)`,offset:1}
 ]};
}
