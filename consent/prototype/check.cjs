const fs=require('node:fs'),assert=require('node:assert/strict');
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const {ctx,db,drive,state}=require('./mock.cjs')(input);
const code='a'.repeat(64),call=(action,data)=>ctx.intake_(action,code,data,session);
assert.throws(()=>ctx.prepareSandbox_());
db.set('MODE','synthetic-only');
ctx.prepareSandbox_();
assert.throws(()=>ctx.root_());
db.set('SELECTED_SANDBOX',db.get('CANDIDATE'));
const root=drive.get(ctx.root_());
root.permissions.push({type:'anyone',role:'reader'});
assert.throws(()=>ctx.root_());
root.permissions.pop();
ctx.testSyntheticCopy();
ctx.testV4Guardian();
const editor=Array.from(drive.values()).filter(f=>f.blob);
assert.deepEqual(editor.map(f=>f.name),['Artist.pdf','Client.pdf','Artist.pdf','Client.pdf']);
for(const f of editor){
  assert.equal(f.blob.includes('/Subtype /Image'),f.name==='Artist.pdf');
}
const sample=editor[0].blob.toString(),sampleClient=editor[1].blob.toString(),sampleGuardian=editor[2].blob.toString();
const challenge=ctx.issue_(code,input.adult.email,input.day);
assert.throws(()=>ctx.intake_('submit',code,input.adult));
assert.throws(()=>ctx.verify_(code,'0'.repeat(64)));
const session=ctx.verify_(code,challenge);
assert.throws(()=>ctx.verify_(code,challenge));
assert.equal(call('start').minorAllowed,false);
assert.throws(()=>ctx.intake_('submit',code,input.adult,challenge));
const d=input.adult,g=input.guardian;
for(const bad of [g,{...d,client_id:'pdf'},{...d,artist_signature:'x'},{...d,artist_date:input.day},
    {...d,email:'other@example.org'},{...d,client_signature:[]},{...d,medical_explanation:''}])
  assert.throws(()=>call('submit',bad));
assert.throws(()=>ctx.pdf_({...g,guardian_signature:g.client_signature},input.day,input.today,'test',true));
for(const edit of [{printed_name:'Other'},{intent:false},{initial_1:''},{client_signature:[]}]){
  assert.throws(()=>ctx.pdf_({...d,...edit},input.day,input.today,'test'));
}
for(const client_id of [{...d.client_id,hex:'00'},{...d.client_id,width:1},{...d.client_id,extra:1},
    {...d.client_id,hex:'%'+d.client_id.hex.slice(1)}])assert.throws(()=>call('submit',{...d,client_id}));
const guardian=ctx.pdf_(g,input.day,input.today,'test',true,true);
const guardianClient=ctx.pdf_(g,input.day,input.today,'test',true,false);
const extended=ctx.pdf_({...d,first:'Αλίκη',last:'Петрова',printed_name:'Αλίκη Петрова',
  medical_explanation:'Línea '.repeat(399)+'FIN',tattoo_description:'W'.repeat(1197)+'END'},input.day,input.today,'test');

const create=ctx.Drive.Files.create;
ctx.Drive.Files.create=(meta,blob)=>{
  if(meta.name==='Client.pdf')throw Error('simulated interruption');
  return create(meta,blob);
};
assert.throws(()=>call('submit',d));
const reserved=JSON.parse(db.get(ctx.key_(code)));
ctx.Drive.Files.create=create;
const res=call('submit',d),before=state.writes;
assert.equal(JSON.parse(db.get(ctx.key_(code))).folder,reserved.folder);
assert.ok(drive.has(reserved.pdf) && drive.has(reserved.clientPdf));
assert.equal(Array.from(drive.values()).filter(f=>f.parents?.[0]===reserved.folder).length,2);
assert.equal(drive.size,state.writes);
assert.equal(call('submit',d).receipt,res.receipt);
assert.throws(()=>call('submit',{...d,last:'Changed'}));
assert.equal(state.writes,before);
assert.throws(()=>call('copy','wrong'));
ctx.testStoredPdf();
assert.equal(state.writes,before);
for(state.status of [302,403,404,500])assert.throws(()=>call('copy',res.receipt),/Drive media HTTP/);
state.status=200;
state.corrupt=true;
assert.throws(()=>call('copy',res.receipt));
state.corrupt=false;
const pdf=call('copy',res.receipt);
const row=JSON.parse(db.get(ctx.key_(code)));
assert.equal(row.review,'pending');
assert.ok(![challenge,session,res.receipt].some(v=>db.get(ctx.key_(code)).includes(v)));
assert.throws(()=>ctx.ownerAction_(row.ref,'approve'));
assert.throws(()=>ctx.intake_('copy',code,res.receipt,'1'.repeat(64)));
const mail=ctx.notification_(row);
assert.deepEqual(JSON.parse(JSON.stringify(mail)),{from:'hello@lovejoymarket.co',to:'hello@lovejoymarket.co',
  subject:'New consent record',body:row.ref+'\nhttps://drive.google.com/drive/folders/'+row.folder});
drive.get(row.clientPdf).permissions.push({role:'reader',type:'user'});
assert.throws(()=>call('copy',res.receipt));
drive.get(row.clientPdf).permissions.pop();
drive.get(row.pdf).permissions.push({role:'reader',type:'user'});
assert.throws(()=>ctx.ownerAction_(row.ref,'reviewed'));
drive.get(row.pdf).permissions.pop();
const artist=drive.get(row.pdf).blob.toString();
assert.equal(drive.get(row.clientPdf).blob.toString('base64'),pdf);
assert.notEqual(artist,Buffer.from(pdf,'base64').toString());
ctx.ownerAction_(row.ref,'reviewed');
assert.equal(JSON.parse(db.get(ctx.key_(code))).reviewedDigest,row.digest);
assert.throws(()=>ctx.ownerAction_(row.ref,'hold'));
assert.equal(call('copy',res.receipt),pdf);
assert.equal(state.writes,before);
const second='c'.repeat(64);
const other=ctx.verify_(second,ctx.issue_(second,d.email,input.day));
const another=ctx.intake_('submit',second,d,other);
assert.throws(()=>ctx.intake_('copy',second,res.receipt,other));
ctx.ownerAction_(another.ref,'revoke');
assert.throws(()=>ctx.intake_('copy',second,another.receipt,other));
const third='d'.repeat(64),late=ctx.issue_(third,d.email,input.day);
state.now+=900000;
assert.throws(()=>ctx.verify_(third,late));
assert.throws(()=>call('copy',res.receipt));
state.now+=3600000;
assert.throws(()=>call('submit',d));
const last='b'.repeat(64),expired=ctx.verify_(last,ctx.issue_(last,d.email,input.day));
state.now+=48*3600000;
assert.throws(()=>ctx.intake_('start',last,null,expired));
process.stdout.write(JSON.stringify({pdf,guardian,guardianClient,artist,sample,sampleClient,sampleGuardian,extended}));
