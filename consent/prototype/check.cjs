const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const db=new Map(),drive=new Map();
let now=Date.now(),writes=0;
const sha=s=>crypto.createHash('sha256').update(s).digest();
const ctx=vm.createContext({
  Date:class extends Date{static now(){return now}},
  PropertiesService:{getScriptProperties:()=>({
    getProperty:k=>db.get(k),setProperty:(k,v)=>db.set(k,v),deleteProperty:k=>db.delete(k)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{getUuid:crypto.randomUUID,formatDate:()=>input.today,DigestAlgorithm:{SHA_256:1},
    computeDigest:(_,s)=>Array.from(sha(s)),newBlob:s=>Buffer.from(s),base64Encode:b=>b.toString('base64')},
  Drive:{Files:{
    generateIds:()=>({ids:[crypto.randomUUID(),crypto.randomUUID()]}),
    create(meta,blob){
      const id=meta.id||crypto.randomUUID();
      if(drive.has(id))throw Error('conflict');
      const file={...meta,id,blob,sha256Checksum:blob&&sha(blob).toString('hex'),ownedByMe:true,
        trashed:false,permissions:[{role:'owner',type:'user'}]};
      drive.set(id,file);writes++;
      return file;
    },
    get(id,opts){return opts.alt?{getBytes:()=>drive.get(id).blob}:drive.get(id)}
  }}
});
for(const f of ['Fields.gs','Pdf.gs','Stage.gs'])vm.runInContext(fs.readFileSync(input.dir+'/'+f,'utf8'),ctx);
const code='a'.repeat(64),call=(action,data)=>ctx.intake_(action,code,data);
assert.throws(()=>ctx.prepareSandbox_());
db.set('MODE','synthetic-only');
ctx.prepareSandbox_();
assert.throws(()=>ctx.root_());
db.set('SELECTED_SANDBOX',db.get('CANDIDATE'));
const root=drive.get(ctx.root_());
root.permissions.push({type:'anyone',role:'reader'});
assert.throws(()=>ctx.root_());
root.permissions.pop();
ctx.verifySandbox_();
ctx.issue_(code,input.adult.email,input.day);
const d=input.adult,g=input.guardian;
for(const bad of [g,{...d,client_id:'pdf'},{...d,artist_signature:'x'},{...d,artist_date:input.day},
    {...d,email:'other@example.org'},{...d,client_signature:[]},{...d,medical_explanation:''}])
  assert.throws(()=>call('submit',bad));
assert.throws(()=>ctx.pdf_({...g,guardian_signature:g.client_signature},input.day,input.today,'test',true));
const guardian=ctx.pdf_(g,input.day,input.today,'test',true);
const create=ctx.Drive.Files.create;
ctx.Drive.Files.create=(meta,blob)=>{
  if(blob)throw Error('simulated interruption');
  return create(meta,blob);
};
assert.throws(()=>call('submit',d));
const reserved=JSON.parse(db.get(ctx.key_(code)));
ctx.Drive.Files.create=create;
const res=call('submit',d),before=writes;
assert.equal(JSON.parse(db.get(ctx.key_(code))).folder,reserved.folder);
assert.ok(drive.has(reserved.pdf));
assert.equal(call('submit',d).receipt,res.receipt);
assert.throws(()=>call('submit',{...d,last:'Changed'}));
assert.equal(writes,before);
assert.throws(()=>call('copy','wrong'));
const pdf=call('copy',res.receipt);
const row=JSON.parse(db.get(ctx.key_(code)));
const mail=ctx.notification_(row);
assert.deepEqual(JSON.parse(JSON.stringify(mail)),{from:'hello@lovejoymarket.co',to:'hello@lovejoymarket.co',
  subject:'New consent record',body:row.ref+'\nhttps://drive.google.com/drive/folders/'+row.folder});
drive.get(row.pdf).permissions.push({role:'reader',type:'user'});
assert.throws(()=>call('copy',res.receipt));
drive.get(row.pdf).permissions.pop();
now+=900000;
assert.throws(()=>call('copy',res.receipt));
ctx.issue_('b'.repeat(64),d.email,input.day);
now+=48*3600000;
assert.throws(()=>ctx.intake_('start','b'.repeat(64)));
process.stdout.write(JSON.stringify({pdf,guardian}));
