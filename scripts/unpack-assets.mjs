// Reconstruct the original static tree from browser-uploadable packs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir=path.join(root,'asset-packs');
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
for(const pack of fs.readdirSync(dir).filter(n=>/^assets-\d+\.tar\.gz$/.test(n)).sort()){
 const packed=path.join(dir,pack);
 for(const name of execFileSync('tar',['-tzf',packed],{encoding:'utf8'}).trim().split('\n')){
  if(!Object.hasOwn(manifest,name)||!name.startsWith('dist/'))throw Error('Unexpected asset path: '+name);
 }
 execFileSync('tar',['-xzf',packed,'-C',root],{stdio:'inherit'});
}
for(const [name,hash] of Object.entries(manifest)){
 const actual=createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
 if(actual!==hash)throw Error('Asset checksum mismatch: '+name);
}
console.log('Restored and verified '+Object.keys(manifest).length+' assets.');
