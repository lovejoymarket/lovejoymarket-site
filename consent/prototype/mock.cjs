const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=input=>{
const db=new Map(),drive=new Map();
const state={now:Date.now(),writes:0,status:200,corrupt:false};
const sha=s=>crypto.createHash('sha256').update(s).digest();

const ctx=vm.createContext({
  ScriptApp:{getOAuthToken:()=>'synthetic'},
  UrlFetchApp:{fetch(url,options){
    const parsed=new URL(url);
    assert.equal(parsed.origin,'https://www.googleapis.com');
    assert.match(parsed.pathname,/^\/drive\/v3\/files\/[a-z0-9-]+$/);
    assert.equal(parsed.search,'?alt=media');
    assert.equal(options.headers.Authorization,'Bearer synthetic');
    assert.equal(options.followRedirects,false);
    const blob=drive.get(parsed.pathname.split('/').pop()).blob;
    return {getResponseCode:()=>state.status,getContent:()=>state.corrupt?Buffer.concat([blob,Buffer.from('changed')]):blob};
  }},
  Date:class extends Date{static now(){return state.now}},
  PropertiesService:{getScriptProperties:()=>({
    getProperties:()=>Object.fromEntries(db),getProperty:k=>db.get(k),setProperty:(k,v)=>db.set(k,v),deleteProperty:k=>db.delete(k)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{base64Decode:s=>Buffer.from(s,'base64'),
    ungzip:b=>({getDataAsString:()=>require('node:zlib').gunzipSync(b).toString()}),
    getUuid:crypto.randomUUID,formatDate:()=>input.today,DigestAlgorithm:{SHA_256:1},
    computeDigest:(_,s)=>Array.from(sha(s)),newBlob:s=>Object.assign(Buffer.from(s),{getDataAsString:()=>Buffer.from(s).toString()}),base64Encode:b=>b.toString('base64')},
  Drive:{Files:{
    generateIds:({count})=>({ids:Array.from({length:count},()=>crypto.randomUUID())}),
    create(meta,blob){
      const id=meta.id||crypto.randomUUID();
      if(drive.has(id))throw Error('conflict');
      const file={...meta,id,blob,sha256Checksum:blob&&sha(blob).toString('hex'),ownedByMe:true,
        trashed:false,permissions:[{role:'owner',type:'user'}]};
      drive.set(id,file);state.writes++;
      return file;
    },
    get(id,opts){assert.ok(!opts.alt);return drive.get(id)}
  }}
});
for(const f of ['Fields.gs','Pdf.gs','Stage.gs'])vm.runInContext(fs.readFileSync(input.dir+'/'+f,'utf8'),ctx);
return {ctx,db,drive,state};
};
