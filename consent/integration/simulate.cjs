const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const [dir,today]=process.argv.slice(2);
const {ctx,db,drive,state}=require('../prototype/mock.cjs')({dir,today});
for(const name of ['Portal','Sign'])vm.runInContext(fs.readFileSync(dir+'/'+name+'.gs','utf8'),ctx);
const email='owner@example.org';
let active=email;
ctx.Session={getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>email})};
db.set('OWNER_ACCOUNT',email);
db.set('MODE','approved-live');
assert.equal(ctx.artistRequest('list').denied,true);
db.set('CONSENT_URL','https://script.google.com/macros/s/practice/dev');
db.set('MODE','synthetic-only');
ctx.prepareSandbox_();db.set('SELECTED_SANDBOX',db.get('CANDIDATE'));
active='';
assert.equal(ctx.artistRequest('list').denied,true);
active=email;
const code='1'.repeat(64),ref=ctx.artistRequest('invite','',{email:'sample@example.org',day:today,code}).ref;
assert.ok(ref);
assert.ok(ctx.artistRequest('pin',ref,{pin:'01234567'}).ok);
for(let i=0;i<5;i++)assert.ok(ctx.clientRequest('verify',code,'00000000').denied);
assert.ok(ctx.clientRequest('verify',code,'01234567').denied);
assert.ok(ctx.artistRequest('revoke',ref).ok);
function handle(req){
  const [fn,...args]=req;
  if(fn==='originals')return [...drive.values()].filter(f=>f.blob).map(f=>f.name).sort();
  if(fn==='later'){state.now+=49*3600000;return true;}
  if(fn==='inspect'){
    const files=Array.from(drive.values()).filter(f=>f.blob);
    assert.equal(files.length,4);
    for(const f of files){
      assert.equal(f.blob.includes('/Subtype /Image'),f.name.startsWith('Artist'));
      assert.equal(f.blob.includes('COUNTERSIGNED'),f.name.includes('final'));
      fs.writeFileSync(dir+'/'+f.name,f.blob);
    }
    assert.ok(Array.from(drive.values()).some(f=>f.name.startsWith(today+' — Sample, Taylor')));
    const row=ctx.records_().find(([,r])=>r.done)[1];
    assert.equal(row.notice,'mock');
    assert.equal(row.review,'countersigned');
    assert.equal(row.reviewedDigest,row.digest);
    assert.ok(ctx.artistRequest('sign',row.ref,{}).denied);
    assert.ok(ctx.artistRequest('revoke',row.ref).ok);
    return true;
  }
  if(fn==='clientRequest'||fn==='artistRequest')return ctx[fn](...args);
  throw Error();
}
require('readline').createInterface({input:process.stdin}).on('line',line=>{
  process.stdout.write(JSON.stringify(handle(JSON.parse(line)))+'\n');
});
