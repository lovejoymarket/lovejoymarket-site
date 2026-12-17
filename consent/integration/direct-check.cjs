const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
const [dir,today]=process.argv.slice(2);
const {ctx,db,drive,state}=require('../prototype/mock.cjs')({dir,today});
vm.runInContext(fs.readFileSync(dir+'/Direct.gs','utf8'),ctx);
assert.equal(ctx.artistRequest,undefined);
assert.ok(ctx.beginForm().denied);
db.set('MODE','approved-live');assert.ok(ctx.beginForm().denied);
db.set('MODE','synthetic-only');
// Exercise the release path only in a disposable VM with fake Drive.
const blank=process.argv[4]==='blank';
if(blank){
 const parent=ctx.Drive.Files.create({mimeType:'application/vnd.google-apps.folder',name:'LoveJoy Market'});
 const folder=ctx.Drive.Files.create({mimeType:parent.mimeType,name:'Tattoo Consent Forms',parents:[parent.id]});
 db.set('PRIVATE_PARENT',parent.id);db.set('PRIVATE_ROOT',folder.id);
 db.set('MODE','approved-live');
 ctx.live_=()=>db.get('MODE')==='approved-live';
}
const root=blank?drive.get(db.get('PRIVATE_ROOT')):ctx.Drive.Files.create({mimeType:'application/vnd.google-apps.folder',appProperties:{purpose:'synthetic-consent-v1'}});
if(!blank){db.set('CANDIDATE',root.id);db.set('SELECTED_SANDBOX',root.id);}
const initial=drive.size;
if(process.argv[4]==='midnight'){
 state.now=Date.parse('2026-12-17T04:59:50Z');
 ctx.Utilities.formatDate=(date,zone)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(date);
 assert.equal(ctx.today_(),'2026-12-16');
}
const create=ctx.Drive.Files.create;
let fail=true;
ctx.Drive.Files.create=(meta,blob)=>{
 if(fail&&blob){fail=false;throw Error()}
 return create(meta,blob)
};
function handle([method,...args]){
 if(method==='beginForm')return ctx.beginForm();
 assert.equal(method,'submitForm');
 const submit=ctx.submitForm;
 if(fail){
   assert.ok(submit(...args).denied);
   state.now+=20000;
   const [token,data,ack]=args;
   assert.ok(submit(token,data,[],'').denied);
   assert.ok(submit(token,data,ack,'spam').denied);
   if(process.argv[4]==='midnight')assert.equal(ctx.today_(),'2026-12-17');
   function denied(stage,patch={}){
     const result=submit(token,{...data,...patch},ack,'');
     assert.equal(JSON.stringify(result),JSON.stringify({denied:true,stage}));
     const row=JSON.parse(db.get('intake_'+ctx.hash_(token)));
     assert.ok(!row.digest&&!row.folder&&!row.pdf);
   }
   denied('DATES',{client_date:'invalid'});
   denied(blank?'VALIDATION':'SAMPLE_ANSWERS',{dob:'invalid'});
   denied('SIGNATURE',{client_signature:[...data.client_signature,[[30,20]]]});
   denied('SIGNATURE',{client_signature:[[[10,10],[12,12]]]});
   denied('IMAGE',{client_id:{...data.client_id,hex:'invalid'}});
   const render=ctx.pdf_;
   ctx.pdf_=()=>{throw Error('sensitive exception must never escape')};
   denied('PDF_RENDER');
   ctx.pdf_=render;
   const generate=ctx.Drive.Files.generateIds;
   ctx.Drive.Files.generateIds=()=>{throw Error()};
   denied('DRIVE_IDS');
   ctx.Drive.Files.generateIds=generate;
   root.permissions.push({role:'reader'});
   assert.ok(submit(...args).denied);
   root.permissions.pop();
   assert.equal(drive.size,initial+0);
   const result=submit(...args);
   assert.equal(result.stage,'PDF_WRITE');assert.equal(drive.size,initial+1);
   return result;
 }
 const result=submit(...args);
 assert.ok(result.ok && submit(...args).ok);
 assert.equal(drive.size,initial+2);
 const file=[...drive.values()].find(f=>f.blob);
 const folder=drive.get(file.parents[0]);
 assert.ok(folder.parents[0]===root.id);
 for(const f of [folder,file])assert.ok(f.ownedByMe&&f.permissions.length===1&&f.permissions[0].role==='owner');
 assert.equal(file.name,'Artist.pdf');
 assert.ok(file.blob.includes('/Subtype /Image'));
 fs.writeFileSync(dir+'/Artist.pdf',file.blob);
 state.now+=7300000;
 assert.ok(submit(...args).denied);
 db.delete('MODE');assert.ok(ctx.beginForm().denied);
 return result;
}
require('readline').createInterface({input:process.stdin}).on('line',line=>process.stdout.write(JSON.stringify(handle(JSON.parse(line)))+'\n'));
