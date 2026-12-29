import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveMotionMode} from '../dist/broadcast-motion.js';
for(const os of [true,false]) {
 assert.equal(resolveMotionMode(null,os),'full');
 assert.equal(resolveMotionMode('full',os),'full');
 assert.equal(resolveMotionMode('reduce',os),'reduced');
 assert.equal(resolveMotionMode('auto',os),os?'reduced':'full');
}
const src=n=>fs.readFileSync(new URL('../dist/'+n,import.meta.url),'utf8');
for(const n of ['broadcast.css','broadcast-v3.css','editorial.css','nba-courtside.css','broadcast-polish.css','pregame-motion.css','break-show.css']){
 assert.ok(src(n).includes('html[data-motion="reduced"]'),n);
 assert.ok(!src(n).includes('prefers-reduced-motion'),n);
 assert.ok(src('broadcast.html').includes(n+'?v='+(['nba-courtside.css','broadcast-polish.css'].includes(n)?'3.12':n==='break-show.css'?'3.27':'3.9')),n);
}
for(const n of ['broadcast.js','court-renderer.js']) {
 assert.ok(src(n).includes('reducedMotion()'),n);
 assert.ok(!src(n).includes('matchMedia(\'(prefers-reduced-motion'),n);
}
assert.ok(src('studio.js').includes('u.searchParams.set("motion","full")'));
console.log('Full broadcast motion with OS reduced-motion preference, explicit reduced/auto options, CSS/JS consistency and cache busting passed.');
