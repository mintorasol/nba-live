'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'asset-packs/manifest.json'),'utf8'));
const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const checked=(rel,expected)=>{
 const p=path.resolve(root,rel);
 if(!p.startsWith(root+path.sep))throw new Error('Invalid archive path: '+rel);
 if(!fs.existsSync(p)||sha(p)!==expected)throw new Error('Missing/corrupt: '+rel);
 return p;
};
if(manifest.version!==1)throw new Error('Unsupported asset manifest');
for(const pack of manifest.archives){
 const file=checked(pack.path,pack.sha256);
 execFileSync('tar',['-xzf',file,'-C',root],{stdio:'inherit'});
}
for(const [rel,hash] of Object.entries(manifest.assets))checked(rel,hash);
console.log('Flagged Out: restored and verified '+Object.keys(manifest.assets).length+' original venue/city assets.');
