import assert from 'node:assert/strict';
import fs from 'node:fs';
import {thumbnailStyle,thumbnailSize,renderArenaGlow,renderThumbnail,arenaGlowPalette,arenaMatchPalette,arenaGlowLayout,createArenaGlowRecipe,cinematicVenue,CINEMATIC_VENUES} from '../dist/youtube.js';
assert.equal(thumbnailStyle('4'),'4');
assert.deepEqual(arenaGlowPalette({abbreviation:'LAL',color:'552583'},'nba','#552583'),['#a62cff','#ffc52e']);
assert.deepEqual(arenaGlowPalette({abbreviation:'BOS',color:'008348'},'nba','#008348'),['#00ef76','#93ffbc']);
assert.equal(arenaMatchPalette({abbreviation:'POR',color:'e03a3e'},{abbreviation:'WSH',color:'e31837',alternateColor:'002b5c'},'nba')[1][0],'#257dff');
assert.match(arenaGlowPalette({abbreviation:'KC',color:'e31837'},'nfl','#e31837')[0],/^#[a-f0-9]{6}$/i);
for(const style of ['1','2','3'])assert.equal(thumbnailStyle(style),style);
assert.equal(thumbnailStyle('missing'),'1');
assert.equal(thumbnailSize('1080').width,1920);
assert.equal(thumbnailSize('720').height,720);
const texts=[];
const gradient={addColorStop(){}};
const ctx=new Proxy({canvas:{width:1280},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,measureText:()=>({width:100}),fillText:t=>texts.push(t),strokeText:t=>texts.push(t)},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
for(const league of ['nba','nfl','ncaaf'])for(const resolution of ['720','1080']){
 const canvas={getContext:()=>ctx};
 renderThumbnail(canvas,{a:{abbreviation:'AAA',color:'cc3366'},b:{abbreviation:'BBB',color:'224499'},meta:{league,final:false}},{},resolution,'4');
 assert.equal(canvas.width,thumbnailSize(resolution).width);
 assert.ok(texts.includes('LIVE'));
}
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
assert.equal((html.match(/<option value="4">Style 4 · Arena Glow<\/option>/g)||[]).length,2);
assert.ok(fs.statSync(new URL('../dist/stadium/football-glow.webp',import.meta.url)).size>10000);
console.log('Arena Glow options, 720/1080 rendering, fallback, all leagues and background asset passed.');

const shapes=[{sw:500,sh:500},{sw:900,sh:300},{sw:220,sh:540},{sw:640,sh:280},{sw:180,sh:600}];
const styles=new Set(),positions=new Set(),sizes=new Set(),rowPairs=new Set();
let rng=8129;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
for(const a of shapes)for(const b of shapes)for(let k=0;k<120;k++){
 const recipe=createArenaGlowRecipe(random),layout=arenaGlowLayout(a,b,recipe);
 assert.deepEqual(layout,arenaGlowLayout(a,b,recipe));
 const {left,right,vs,sky}=layout;
 assert.equal(left.y,right.y);assert.equal(vs.x,640);assert.equal(left.x,297);assert.equal(right.x,983);rowPairs.add(left.y+":"+vs.y);
 assert.ok(Math.abs(left.w/left.h-a.sw/a.sh)<1e-9);
 assert.ok(Math.abs(right.w/right.h-b.sw/b.sh)<1e-9);
 for(const c of [left,right]){assert.ok(c.x-c.w/2>=46&&c.x+c.w/2<=1234);assert.ok(c.y-c.h/2>=170&&c.y+c.h/2<=689);}
 assert.ok(vs.x-vs.width/2>=left.x+left.w/2+7);
 assert.ok(vs.x+vs.width/2<=right.x-right.w/2-7);
 assert.ok(vs.width>=96&&vs.width<=228);
 styles.add(sky);positions.add(Math.round(vs.y));sizes.add(Math.round(vs.width));
}
assert.equal(styles.size,12);assert.equal(positions.size,5);assert.ok(sizes.size>60);
for(const row of [440,465,485])for(const y of [420,446,465,484,508])assert.ok(rowPairs.has(row+":"+y));
const base=createArenaGlowRecipe(()=>.5);
for(const shape of shapes){
 const normal=arenaGlowLayout(shape,shape,base);
 for(const n of [0,1]){
  const changed=arenaGlowLayout(shape,shape,{...base,leftSize:n,rightSize:n});
  for(const key of ['left','right'])for(const dimension of ['w','h']){
   const ratio=changed[key][dimension]/normal[key][dimension];assert.ok(ratio>=.959&&ratio<=1.041);
  }
 }
}
const a=shapes[0],b=shapes[1];
const upper=arenaGlowLayout(a,b,{...base,logoY:0,vsY:.5}),lower=arenaGlowLayout(a,b,{...base,logoY:1,vsY:.5});
assert.notEqual(upper.left.y,lower.left.y);assert.equal(upper.vs.y,lower.vs.y);
const vsUp=arenaGlowLayout(a,b,{...base,vsY:0}),vsDown=arenaGlowLayout(a,b,{...base,vsY:1});
assert.equal(vsUp.left.y,vsDown.left.y);assert.notEqual(vsUp.vs.y,vsDown.vs.y);
console.log('3000 adaptive layouts: preserved aspect ratios, safe bounds, no crest/VS overlap, all sky grades, deterministic recipe, exactly aligned crests, subtle +/- 4% sizing and horizontally centered VS.');

assert.equal(cinematicVenue({name:"Target Center"}).file,"stadium/signage-target.webp");
assert.equal(cinematicVenue("SoFi Stadium").file,"stadium/signage-sofi.webp");
assert.equal(cinematicVenue("Unknown stadium"),null);
for(const a of CINEMATIC_VENUES) assert.ok(fs.statSync(new URL("../dist/"+a.file,import.meta.url)).size>10000);
assert.ok(!fs.readFileSync(new URL("../dist/youtube.js",import.meta.url),"utf8").includes("sport(ctx,model.meta.venue"));
console.log("Exact venue assets, attribution references, and no stamped venue names passed.");

assert.equal(CINEMATIC_VENUES.length,193);
for(const [venue,file] of [["United Center","united"],["Madison Square Garden","msg"],["Lambeau Field","lambeau"],["Michigan Stadium","michigan"]]) {
 assert.equal(cinematicVenue(venue)?.file,"stadium/signage-"+file+".webp");
}
assert.equal(cinematicVenue("United Center Annex"),null);
console.log("Full 193-venue cinematic catalog available.");
