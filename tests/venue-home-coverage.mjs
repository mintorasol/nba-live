import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {cinematicVenue,CINEMATIC_VENUES} from '../dist/youtube.js';
const master=JSON.parse(fs.readFileSync(new URL('./venue-master.json',import.meta.url),'utf8'));
assert.equal(master.length,198);
assert.equal(new Set(master.map(x=>x.slug)).size,193);
for(const x of master){
 const artwork=cinematicVenue({name:x.venue,city:x.city});
 assert.equal(artwork?.file,'stadium/signage-'+x.slug+'.webp',x.league+' '+x.team+' '+x.venue);
}
assert.equal(cinematicVenue('Memorial Stadium'),null);
assert.equal(cinematicVenue('Staples Center')?.file,'stadium/signage-crypto.webp');
assert.equal(cinematicVenue('GEHA Field at Arrowhead Stadium')?.file,'stadium/signage-nfl-arrowhead-stadium.webp');
assert.equal(cinematicVenue('Unknown neutral site'),null);
const hashes=new Set();
for(const x of CINEMATIC_VENUES){
 const data=fs.readFileSync(new URL('../dist/'+x.file,import.meta.url));
 assert.equal(data.toString('ascii',0,4),'RIFF');
 assert.equal(data.toString('ascii',8,12),'WEBP');
 hashes.add(createHash('sha256').update(data).digest('hex'));
}
assert.equal(hashes.size,193);
console.log('198 home-venue entries; all 193 unique files and exact venue lookups passed.');
