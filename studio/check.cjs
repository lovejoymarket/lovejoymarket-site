// Run from repository root: node studio/check.cjs. No account or network used.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const store=new Map(),mail=[];
let intervals=[],failure=false;
const windows=[];
let failWindow=0;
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
  Calendar:{Freebusy:{query:({timeMin,timeMax})=>{
    const a=Date.parse(timeMin),b=Date.parse(timeMax);
    windows.push([a,b]);
    const busy=intervals.filter(item=>!item.start || (Date.parse(item.start)<b && Date.parse(item.end)>a));
    const errors=windows.length===failWindow?[{reason:'internalError'}]:[];
    return {calendars:{studio:{busy,errors,privateNotes:'must never appear'}}};
  }}}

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
assert.deepEqual(Array.from(starts('2027-05-31',3)),[]);
assert.deepEqual(Array.from(starts('2027-01-05',1)),[Date.parse('2027-01-06T01:00Z')]);
assert.equal(starts('2027-01-05',3).length,0);
for(let week=0;week<10;week++){
 for(let day=0;day<2;day++){
  const date=new Date(Date.UTC(2027,0,5+week*7+day)).toISOString().slice(0,10);
  const b=Date.parse(date+'T20:00:00-05:00');
  assert.deepEqual(Array.from(rules.starts(date,1,[],0)),[b]);
  assert.equal(rules.starts(date,3,[],0).length,0);
  assert.equal(rules.starts(date,6,[],0).length,0);
  assert.equal(rules.starts(date,1,[[b,b+4800000]],0).length,0);
 }
 const monday=new Date(Date.UTC(2027,0,4+week*7)).toISOString().slice(0,10);
 assert.equal(rules.starts(monday,1,[],0).length,5);
 assert.equal(rules.starts(monday,3,[],0).length,5);
 assert.equal(rules.starts(monday,6,[],0).length,0);
}
assert.equal(rules.starts('2027-03-15',1,[],0).length,0);
assert.deepEqual(Array.from(rules.starts('2027-03-16',1,[],0)),[Date.parse('2027-03-16T17:00:00-04:00'),Date.parse('2027-03-16T18:00:00-04:00')]);
assert.equal(starts('2027-06-01',1).length,0);
assert.equal(rules.starts('2026-12-21',1,[],t('21T18:30')).length,1);
assert.equal(rules.starts('2026-12-21',1,null).length,0);
const first=Date.parse('2026-12-21T05:00Z'),last=Date.parse('2027-06-01T04:00Z');
const span=28*86400000,edge=first+span;
intervals=[{start:new Date(edge-60000).toISOString(),end:new Date(edge+60000).toISOString()},
  {start:new Date(last-60000).toISOString(),end:new Date(last).toISOString()}];
assert.deepEqual(JSON.parse(JSON.stringify(sandbox.busy_(false))),[[edge-60000,edge+60000],[last-60000,last]]);
function publicStarts(blocks){
  const open={1:[],3:[],6:[]};
  for(let d=Date.parse(rules.first);d<=Date.parse(rules.last);d+=86400000){
    for(const h of [1,3,6])open[h].push(...rules.starts(new Date(d).toISOString().slice(0,10),h,blocks));
  }
  assert.deepEqual(sandbox.doGet(),{ok:true,open});
}
publicStarts([]);
assert.equal(windows.length,6);
windows.forEach(([a,b],i)=>{
  assert.equal(a,first+i*span);
  assert.equal(b,Math.min(last,a+span));
});
sandbox.doGet();assert.equal(windows.length,6);
store.clear();windows.length=0;failWindow=3;
assert.deepEqual(sandbox.doGet(),{ok:false});
assert(!store.has('spring27'));
failWindow=0;
console.log('Six continuous windows, DST, boundary merge, cache and partial failure passed.');
for(const [a,b] of busy.slice(1)){
  intervals=[{start:new Date(a).toISOString(),end:new Date(b).toISOString()}];
  store.clear();publicStarts([[a,b]]);
}
intervals=[];store.clear();publicStarts([]);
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

// Simulate Sheets without ever writing a real review.
const rows=[Array.from(vm.runInNewContext('reviewColumns',sandbox))];
const sheet={
  getLastRow:()=>rows.length,
  appendRow:r=>rows.push(Array.from(r,v=>String(v).replace(/^'/,''))),
  getRange:(row,col,count,width)=>({
    getDisplayValues:()=>rows.slice(row-1,row-1+count).map(r=>r.slice(col-1,col-1+width)),
    createTextFinder:id=>({matchEntireCell:()=>({findNext:()=>rows.find(r=>r[0]===id)})})
  })
};
sandbox.SpreadsheetApp={openById:()=>({getSheetByName:()=>sheet})};
const read=()=>sandbox.doGet({parameter:{action:'reviews'}});
for(let n=1;n<=5;n++){
  const fields={displayName:'=TEST',rating:String(n),experience:'Workshop',review:'<b>Test</b>',feedback:'PRIVATE',consent:'on'};
  const survey={kind:'guestbook-review',started:1,requestId:crypto.randomUUID(),fields};
  assert(!post({...survey,fields:{...fields,consent:''}}).ok);
  assert(!post({...survey,fields:{...fields,company_url:'spam'}}).ok);
  assert(post(survey).ok && post(survey).ok && post({...survey,requestId:crypto.randomUUID()}).ok);
  assert.equal(rows.length,n+1);
  assert.equal(rows[n][2],'Pending');
  assert.equal(read().reviews.length,n-1);
  rows[n][2]='Approved';
  assert.deepEqual(read().reviews[0],{displayName:'=TEST',rating:n,experience:'Workshop',review:'<b>Test</b>'});
}
rows[1][8]='No';rows[2][2]='Rejected';
assert.equal(read().reviews.length,3);
assert(!JSON.stringify(read()).includes('PRIVATE'));
rows[0].reverse();
assert.deepEqual(read(),{ok:false});
console.log('Mock guestbook moderation, consent, ratings, deduplication and column safety passed.');

// Verify the actual inquiry gate with fresh FreeBusy data, including the
// previously bypassed unknown-length form. No real client info or sends.
const sample={name:'Sample Client',email:'sample@example.test',session:'unsure',placement:'test',size:'test',availability:'selected date',guest:'none',idea:'test',booking_acknowledged:'yes',guests_acknowledged:'yes',policies_acknowledged:'yes'};
const stamp=(d,t)=>String(Date.parse(d+'T'+t+':00-05:00'));
const day16='2027-01-16',day23='2027-01-23';
intervals=[{start:day16+'T00:00:00-05:00',end:'2027-01-17T00:00:00-05:00'}];
store.clear();
assert.throws(()=>sandbox.verify_('tattoo-inquiry',sample),/invalid/);
assert.throws(()=>sandbox.verify_('tattoo-inquiry',{...sample,provisional_requested:stamp(day16,'12:00')}),/busy/);
assert.equal(sandbox.verify_('tattoo-inquiry',{...sample,provisional_requested:stamp(day23,'12:00')}),'Traditional tattoo');
assert.throws(()=>sandbox.verify_('tattoo-inquiry',{...sample,provisional_requested:stamp(day23,'12:00'),provisional_alternate:stamp(day16,'12:00')}),/busy/);
assert.throws(()=>sandbox.verify_('tattoo-inquiry',{...sample,session:'1hour',requested:stamp(day16,'12:00')}),/busy/);
assert.throws(()=>sandbox.verify_('tattoo-inquiry',{...sample,session:'1hour',requested:stamp('2027-01-05','17:30')}),/busy/);
assert.equal(sandbox.verify_('tattoo-inquiry',{...sample,session:'1hour',requested:stamp('2027-01-05','20:00')}),'Traditional tattoo');
assert.throws(()=>sandbox.verify_('tattoo-inquiry',{...sample,session:'1hour',requested:stamp('2027-01-05','16:00')}),/busy/);
assert.throws(()=>sandbox.verify_('tattoo-inquiry',{...sample,session:'3hour',requested:stamp('2027-01-06','20:00')}),/busy/);
assert.throws(()=>sandbox.verify_('holiday-certificates',{name:'Sample',email:'sample@example.test',terms:'on',session:'1 hour',provisional_requested:stamp(day16,'12:00')}),/busy/);
assert.equal(sandbox.verify_('holiday-certificates',{name:'Sample',email:'sample@example.test',terms:'on',session:'1 hour',provisional_requested:stamp(day23,'12:00')}),'Certificate help');
console.log('Structured inquiry dates: blocked primary/backup, unsure, Tuesday and certificate help checks passed.');
