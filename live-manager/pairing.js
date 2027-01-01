"use strict";
// All encryption happens in the local browsers, with native Web Crypto.
// The RDP's private key exists only in its open tab.
globalThis.FOPairing = (() => {
 const encoder=new TextEncoder(), decoder=new TextDecoder();
 const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
 const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const encode=o=>b64(encoder.encode(JSON.stringify(o)));
 const decode=s=>{try{if(typeof s!=="string"||s.length>24000)throw Error();const o=JSON.parse(decoder.decode(un64(s.replace(/\s/g,""))));if(!o||typeof o!=="object")throw Error();return o}catch{throw Error("Invalid transfer code. Copy the entire code from the other computer.")}};
 async function request(){
  const keys=await crypto.subtle.generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["encrypt","decrypt"]);
  const data={v:2,id:crypto.randomUUID(),key:b64(await crypto.subtle.exportKey("spki",keys.publicKey))};
  return {privateKey:keys.privateKey,data,code:encode(data)};
 }
 async function parseRequest(code){
  const data=decode(code);
  if(data.v!==2)throw Error("Use V3.34 on both devices and generate a new pairing code.");
  if(typeof data.id!=="string"||!/^[0-9a-f-]{36}$/i.test(data.id)||typeof data.key!=="string"||data.key.length>1500)throw Error("Invalid pairing request. Copy the complete code from your RDP.");
  const key=await crypto.subtle.importKey("spki",un64(data.key),{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);
  if(key.algorithm.modulusLength!==2048)throw Error("Invalid pairing key.");
  return {data,key};
 }
 async function encrypt(parsed,payload){
  const {data,key}=parsed;
  const aes=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const aad=encoder.encode(data.id);
  const plain=encoder.encode(JSON.stringify({id:data.id,payload}));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad},aes,plain);
  const wrapped=await crypto.subtle.encrypt({name:"RSA-OAEP"},key,await crypto.subtle.exportKey("raw",aes));
  return encode({v:2,id:data.id,iv:b64(iv),key:b64(wrapped),cipher:b64(cipher)});
 }
 async function decrypt(pair,code){
  if(!pair||!pair.privateKey)throw Error("Generate a new pairing request on this RDP.");
  const e=decode(code);
  if(e.v!==2||e.id!==pair.data.id)throw Error("This response belongs to another pairing request.");
  try{
   const raw=await crypto.subtle.decrypt({name:"RSA-OAEP"},pair.privateKey,un64(e.key));
   const aes=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
   const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(e.iv),additionalData:encoder.encode(e.id)},aes,un64(e.cipher));
   const body=JSON.parse(decoder.decode(plain));
   if(body.id!==pair.data.id||!body.payload)throw Error("Invalid payload");
   return body.payload;
  }catch{throw Error("Cannot decrypt this response. Check the code or create a new request.")}
 }
 return {request,parseRequest,encrypt,decrypt};
})();
