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
   assert.ok(submit(token,{...data,dob:'invalid'},ack,'').denied);
   root.permissions.push({role:'reader'});
   assert.ok(submit(...args).denied);
   root.permissions.pop();
   assert.equal(drive.size,initial+0);
   const result=submit(...args);
   assert.ok(result.denied);assert.equal(drive.size,initial+1);
   return result;
 }
 const result=submit(...args);
 assert.ok(result.ok && submit(...args).ok);
 assert.equal(drive.size,initial+2);
 const file=[...drive.values()].find(f=>f.blob);
 assert.equal(file.name,'Artist.pdf');
 assert.ok(file.blob.includes('/Subtype /Image'));
 fs.writeFileSync(dir+'/Artist.pdf',file.blob);
 state.now+=7300000;
 assert.ok(submit(...args).denied);
 db.delete('MODE');assert.ok(ctx.beginForm().denied);
 return result;
}
require('readline').createInterface({input:process.stdin}).on('line',line=>process.stdout.write(JSON.stringify(handle(JSON.parse(line)))+'\n'));
