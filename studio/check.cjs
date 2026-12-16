// Run from repository root: node studio/check.cjs. No account or network used.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const store=new Map(),mail=[];
let intervals=[],failure=false;
const sandbox={
  PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'studio'})},
  CacheService:{getScriptCache:()=>({get:k=>store.get(k),put:(k,v)=>store.set(k,v)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,hasLock:()=>true,releaseLock(){}})},
  ContentService:{MimeType:{JSON:1},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  Utilities:{
    Charset:{UTF_8:1},DigestAlgorithm:{SHA_256:1},
    computeDigest:(_,s)=>Array.from(crypto.createHash('sha256').update(s).digest()),
    base64Decode:s=>new Int8Array(Buffer.from(s,'base64')),
    newBlob:(bytes,mime,name)=>({mime,name}),
    formatDate:(d,z)=>new Intl.DateTimeFormat('sv-SE',{timeZone:z}).format(d)
  },
  MailApp:{getRemainingDailyQuota:()=>20,sendEmail:m=>{if(failure)throw Error();mail.push(m);}},
  Calendar:{Freebusy:{query:()=>({calendars:{studio:{busy:intervals,privateNotes:'must never appear'}}})}}
};
const source=['studio-rules.js','gift-pool.js','studio/Code.gs'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
vm.runInNewContext(source+'\nthis.rules=studio;Date.now=()=>Date.parse("2026-12-16T16:00Z");',sandbox);
const rules=sandbox.rules;
const t=s=>Date.parse('2026-12-'+s+'-05:00');
const busy=[[t('20T11:00'),t('20T14:20')],[t('27T18:00'),t('27T21:30')],[t('31T11:00'),t('31T17:30')]];
const starts=(d,h)=>rules.starts(d,h,busy);
assert.equal(starts('2026-12-20',1).length,0);
assert.equal(starts('2026-12-21',3).length,5);
assert.equal(starts('2026-12-27',6).length,0);
assert.equal(starts('2026-12-27',3).at(-1),t('27T14:30'));
assert.equal(starts('2026-12-31',1)[0],t('31T17:30'));
assert.equal(starts('2027-02-28',6).length,2);
assert.equal(starts('2027-03-01',6).length,0);
assert.equal(starts('2027-03-13',6)[0],Date.parse('2027-03-13T17:00Z'));
assert.equal(starts('2027-03-14',6)[0],Date.parse('2027-03-14T16:00Z'));
assert.equal(starts('2027-05-31',3).at(-1),Date.parse('2027-05-31T23:00Z'));
assert.equal(starts('2027-06-01',1).length,0);
assert.equal(rules.starts('2026-12-21',1,[],t('21T18:30')).length,1);
assert.equal(rules.starts('2026-12-21',1,null).length,0);
for(const [a,b] of busy.slice(1)){
  intervals=[{start:new Date(a).toISOString(),end:new Date(b).toISOString()}];
  store.clear();assert.deepEqual(sandbox.doGet(),{ok:true,busy:[[a,b]]});
}
intervals=[];store.clear();assert.deepEqual(sandbox.doGet(),{ok:true,busy:[]});
intervals=[{}];store.clear();assert.deepEqual(sandbox.doGet(),{ok:false});intervals=[];
const post=obj=>{
  const contents=JSON.stringify(obj);
  return sandbox.doPost({postData:{contents},contentLength:contents.length});
};
const data={kind:'market-application-vendor',started:1,requestId:crypto.randomUUID(),images:[],
  fields:{name:'Test',business:'Test',email:'test@example.com',offerings:'Test'}};
assert(!post({...data,images:[{role:'reference',data:'fake'}]}).ok);
assert(!post({...data,fields:{...data.fields,company_url:'spam'}}).ok);
assert(!post({...data,fields:{...data.fields,email:'bad'}}).ok);
assert(!post({...data,images:['x'.repeat(12100001)]}).ok);
failure=true;assert(!post(data).ok);failure=false;
assert(post(data).ok && post(data).ok && mail.length===1);
assert.equal(mail[0].replyTo,data.fields.email);
assert.equal(mail[0].to,'hello@lovejoymarket.co');
assert(!post({...data,requestId:crypto.randomUUID(),images:Array(7).fill({})}).ok);
console.log('Scheduling, DST, privacy, mock FreeBusy changes, limits, mail errors, reply-to and deduplication passed.');
if(process.argv[2]){
  const req=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  req.started=1;
  assert(!post({...req,fields:{...req.fields,alternate:req.fields.requested}}).ok);
  assert(!post({...req,fields:{...req.fields,original_hours:'6'}}).ok);
  const start=+req.fields.requested;
  intervals=[{start:new Date(start).toISOString(),end:new Date(start+60000).toISOString()}];
  assert.equal(post(req).error,'busy');intervals=[];
  assert(post(req).ok);
  assert.equal(mail.at(-1).attachments.length,2);
  assert.equal(mail.at(-1).replyTo,req.fields.email);
  console.log('Simulated certificate mail, two real browser JPEGs, conflict and mismatch checks passed.');
}
