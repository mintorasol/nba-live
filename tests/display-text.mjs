import assert from 'node:assert/strict';
import fs from 'node:fs';
import {displayText} from '../dist/display-text.js';
for (const [input,expected] of [
 ['Crypto.com Arena','Crypto Arena'],
 ['HardRock.net Stadium','HardRock Stadium'],
 ['www.example.ltd','example'],
 ['https://www.example.co.uk/news','example'],
 ['game.edl','game'],
 ['ESPN NEWS','Sports'],
 ['ESPN.com','Sports'],
 ['NFL on ESPN+','NFL on Sports'],
 ['ESPN2','Sports'],
 ['T.J. Warren · 3.5 PTS · 1:37','T.J. Warren · 3.5 PTS · 1:37']
]) assert.equal(displayText(input),expected,input);
const read=n=>fs.readFileSync(new URL('../dist/'+n, import.meta.url),'utf8');
assert.ok(read('broadcast.js').includes('https://site.api.espn.com/'));
assert.ok(read('broadcast.js').includes('htmlEscape(u)'));
assert.ok(read('studio.js').includes('htmlEscape(u)'));
assert.ok(!/espn/i.test(read('index.html')));
assert.ok(read('broadcast.js').includes("label=mode===1?'NEWS'"));
console.log('Display labels sanitized across leagues; feed and logo addresses retained.');
