import {hashText} from './scene-plan.js';
export const POSITIONS=['top-left','top-center','top-right','bottom-left','bottom-center','bottom-right'];
export const CLOCKS=['amber','navy','ice','split','outline'];
export const FRAMES=['glass','ink','accent','light'];
export const PRESET_COUNT=POSITIONS.length*CLOCKS.length*FRAMES.length;
export function normalizePresentation(value){
 if(value===null||value===undefined||String(value).trim()===''||value==='auto')return 'auto';
 const n=Number(value);return Number.isInteger(n)&&n>=0&&n<PRESET_COUNT?String(n):'auto';
}
export function presetForIndex(index){
 const n=Number(normalizePresentation(index));if(!Number.isFinite(n))return null;
 const frame=FRAMES[Math.floor(n/30)];
 return {index:n,position:POSITIONS[n%6],clock:CLOCKS[Math.floor(n/6)%5],frame,ticker:'bottom'};
}
export function pregamePreset(key,sequence=0,preferred='auto'){
 const manual=normalizePresentation(preferred);if(manual!=='auto')return presetForIndex(manual);
 const seed=hashText(key+'|presentation');
 const steps=[7,11,13,17,19,23,29,31,37,41,43,47,49,53,59];
 return presetForIndex((seed%PRESET_COUNT+Math.max(0,Math.floor(sequence))*steps[hashText(key+'|step')%steps.length])%PRESET_COUNT);
}
export function presetLabel(index){
 const p=presetForIndex(index);return p?('Style '+String(p.index+1).padStart(3,'0')+' · '+p.position.replace('-',' ')+ ' · '+p.clock+' / '+p.frame):'Auto Random · 120 styles';
}

// The crawl always occupies the bottom edge; only intentional full-screen scenes temporarily hide it.
export function tickerVisibility(phase,scene,enabled=true){
 if(!enabled)return 'hidden';
 if(phase==='pre'&&scene==='kickoff-focus')return 'hidden';
 if(phase!=='pre'&&(['halfhero','finalhero'].includes(scene)||String(scene).startsWith('game-category-')))return 'hidden';
 return 'visible';
}
