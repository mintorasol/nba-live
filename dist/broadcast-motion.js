// A broadcast source is a composed production surface, so its default is full
// motion, independent of the embedded browser's OS accessibility preference.
// Opt into reduced or OS-controlled motion with motion=reduce or motion=auto.
export function resolveMotionMode(requested,osReduced=false){
 return requested==='reduce'||requested==='reduced'||(requested==='auto'&&osReduced)?'reduced':'full';
}
export function initBroadcastMotion(requested){
 const root=document.documentElement;
 const media=window.matchMedia('(prefers-reduced-motion: reduce)');
 const apply=()=>{root.dataset.motion=resolveMotionMode(requested,media.matches)};
 apply();
 if(requested==='auto'){
  if(media.addEventListener)media.addEventListener('change',apply);
  else media.addListener?.(apply);
 }
}
export const reducedMotion=()=>typeof document!=='undefined'&&document.documentElement.dataset.motion==='reduced';
