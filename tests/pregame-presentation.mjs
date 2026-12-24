import assert from 'node:assert/strict';
import {PRESET_COUNT,pregamePreset,presetForIndex,normalizePresentation,presetLabel,tickerVisibility} from '../dist/pregame-presentation.js';
assert.equal(PRESET_COUNT,120);
const sequence=Array.from({length:120},(_,i)=>pregamePreset('nba:123',i));
assert.equal(new Set(sequence.map(p=>p.index)).size,120);
assert.equal(new Set(sequence.map(p=>[p.position,p.clock,p.frame].join('|'))).size,120);
for(let i=1;i<120;i++)assert.notEqual(sequence[i-1].position,sequence[i].position);
assert.deepEqual(sequence,Array.from({length:120},(_,i)=>pregamePreset('nba:123',i)));
assert.notDeepEqual(sequence,Array.from({length:120},(_,i)=>pregamePreset('nfl:456',i)));
for(let i=0;i<120;i++){assert.deepEqual(pregamePreset('nba:123',77,String(i)),presetForIndex(i));assert.ok(presetLabel(i).startsWith('Style '))}
for(const x of [null,undefined,'','auto','120','-1','NaN','1.5'])assert.equal(normalizePresentation(x),'auto');
console.log('All 120 combinations unique; stable match-specific shuffle, changing clock position, manual presets, and safe defaults passed');

// No preset can move the ticker up. Normal scenes always keep it visible.
for(let i=0;i<PRESET_COUNT;i++)assert.equal(presetForIndex(i).ticker,'bottom');
for(const phase of ['pre','live','half','timeout','final'])assert.equal(tickerVisibility(phase,'compare'),'visible');
assert.equal(tickerVisibility('pre','kickoff-focus'),'hidden');
assert.equal(tickerVisibility('half','halfhero'),'hidden');
assert.equal(tickerVisibility('final','finalhero'),'hidden');
assert.equal(tickerVisibility('live','field',false),'hidden');
console.log('Ticker always stays at bottom; deliberate full-screen scenes and explicit off remain supported.');

assert.equal(tickerVisibility('pre','game-category-1'),'visible');
assert.equal(tickerVisibility('half','game-category-1'),'hidden');
