import assert from 'node:assert/strict';
import {generateMetadata,tagCost,TAG_LIMIT} from '../dist/youtube.js';
const t=(displayName,name,abbreviation)=>({displayName,name,abbreviation});
const fixtures=[
 ['nba',t('Los Angeles Lakers','Lakers','LAL'),t('Golden State Warriors','Warriors','GSW')],
 ['ncaam',t('Duke Blue Devils','Blue Devils','DUKE'),t('North Carolina Tar Heels','Tar Heels','UNC')],
 ['nfl',t('Kansas City Chiefs','Chiefs','KC'),t('Pittsburgh Steelers','Steelers','PIT')],
 ['ncaaf',t('Ohio State Buckeyes','Buckeyes','OSU'),t('Michigan Wolverines','Wolverines','MICH')],
 ['ncaaf',t('Louisiana State University Tigers','Tigers','LSU'),t('University of Massachusetts Minutemen','Minutemen','UMASS')]
];
const event=(a,b,state)=>({date:'2026-12-25T20:00:00Z',week:{number:16},season:{type:2},competitions:[{status:{type:{state}},competitors:[{team:a,homeAway:'away'},{team:b,homeAway:'home'}]}]});
const all=[];
for(const [league,a,b] of fixtures) for(const state of ['pre','in','post']){
 const {title,description,tags}=generateMetadata(event(a,b,state),{league,musicEnabled:false});
 const arr=tags.split(', ');
 assert.ok(title.length<=100);
 assert.ok(description.length<5000);
 assert.ok(tags.length<=TAG_LIMIT&&tagCost(tags)<=TAG_LIMIT,tagCost(tags));
 assert.equal(arr.length,new Set(arr.map(x=>x.toLowerCase())).size);
 assert.ok(arr.includes(a.displayName)&&arr.includes(b.displayName));
 assert.ok(arr.includes(a.displayName+' vs '+b.displayName));
 const hashtagLine=description.split('\n').at(-1);
 const expected=['#'+a.name.toLowerCase().replace(/[^a-z0-9]/g,''),'#'+b.name.toLowerCase().replace(/[^a-z0-9]/g,''),'#'+league].join(' ');
 assert.equal(description.split('\n')[0],a.name+' vs '+b.name+' — '+league.toUpperCase()+(state==='post'?' game recap':' live scoreboard'));
 if(state!=='post')assert.ok(title.endsWith('Live Scoreboard & play_by_play'));
 if(league==='ncaam'){assert.match(description,/half-by-half/);assert.ok(!description.includes('scoring drives'));assert.ok(description.includes('tip-off:'));}
 assert.equal(hashtagLine,expected);
 const tagLine=description.split('\n').find(x=>x.startsWith('Tags: '));
 assert.ok(tagLine.includes(a.displayName)&&tagLine.includes(b.displayName));
 assert.ok(tagLine.split(', ').length>=12&&tagLine.split(', ').length<=16);
 assert.ok(!description.includes(tags));
 assert.ok(description.includes('does not show live'));
 if(state==='post')assert.ok(!arr.some(tag=>/\blive\b/i.test(tag)));
 if(league==='nfl')assert.ok(arr.includes('NFL Week 16'));
 if(league!=='nba')assert.ok(!/\bnba\b/i.test(tags));
 if(state==='in')all.push(tags);
}
assert.equal(new Set(all).size,fixtures.length);
console.log('NBA, NFL, NCAAF dynamic match tags, final metadata, deduplication, match-specific hashtags and character limit passed.');
