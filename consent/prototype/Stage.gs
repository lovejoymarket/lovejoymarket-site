// No web entry point, triggers, email or public access in this code.
const FOLDER_='application/vnd.google-apps.folder';
const META_='id,name,parents,mimeType,ownedByMe,trashed,permissions(type,role),sha256Checksum,appProperties';
function props_(){return PropertiesService.getScriptProperties();}
function hash_(s){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s)
    .map(n=>('0'+(n&255).toString(16)).slice(-2)).join('');
}
function owner_(id,type,parent){
  const f=Drive.Files.get(id,{fields:META_});
  check_(f.id===id && f.ownedByMe===true && f.trashed===false && f.mimeType===type &&
         f.permissions.length===1 && f.permissions[0].type==='user' &&
         f.permissions[0].role==='owner' && (!parent||(f.parents.length===1&&f.parents[0]===parent)));
  return f;
}
// Run only after owner approval in a standalone private project.
function prepareSandbox_(){
  const p=props_();
  check_(p.getProperty('MODE')==='synthetic-only' && !p.getProperty('CANDIDATE'));
  const f=Drive.Files.create({name:'LoveJoy synthetic consent only',mimeType:FOLDER_,
    appProperties:{purpose:'synthetic-consent-v1'}});
  p.setProperty('CANDIDATE',f.id);
  owner_(f.id,FOLDER_);
}
function root_(){
  if(typeof live_==='function' && live_())return productionRoot_();
  const p=props_(),id=p.getProperty('SELECTED_SANDBOX');
  check_(p.getProperty('MODE')==='synthetic-only' && id && p.getProperty('CANDIDATE')===id);
  check_(owner_(id,FOLDER_).appProperties.purpose==='synthetic-consent-v1');
  return id;
}
function locked_(fn){
  const l=LockService.getScriptLock();
  l.waitLock(5000);
  try{return fn();}finally{l.releaseLock();}
}
function key_(code){
  check_(typeof code==='string'&&/^[0-9a-f]{64}$/.test(code));
  return 'invite_'+hash_(code);
}
function secret_(){return hash_(Utilities.getUuid()+Utilities.getUuid());}
function issue_(code,email,day,guardianFixture=false){
  return locked_(()=>{
    const p=props_(),k=key_(code);
    check_(!p.getProperty(k)&&email==='sample@example.org');
    const challenge=secret_();
    p.setProperty(k,JSON.stringify({guardianFixture,challengeHash:hash_(challenge),challengeEnd:Date.now()+600000,root:root_(),day:date_(day),emailHash:hash_(email),
      expires:Date.now()+48*3600000,ref:Utilities.getUuid()}));
    // Synthetic editor harness substitutes for an independent, verified channel.
    // Never return the challenge through a client interface.
    return challenge;
  });
}
function notification_(r){
  check_(/^[\w-]+$/.test(r.folder)&&/^[a-z0-9-]+$/.test(r.ref));
  const mailbox='hello@lovejoymarket.co';
  return {from:mailbox,to:mailbox,subject:'New consent record',
    body:r.ref+'\nhttps://drive.google.com/drive/folders/'+r.folder};
}
function ensure_(id,parent,type,digest,blob,name){
  const meta={id,parents:[parent],mimeType:type,name:name||'Synthetic '+id};
  // A timeout or conflict never allocates a replacement. Verify the reserved ID.
  try{Drive.Files.create(meta,blob||null);}catch(ignored){}
  const f=owner_(id,type,parent);
  check_(f.name===meta.name && (!blob||f.sha256Checksum===digest));
}
function verify_(code,challenge){
  return locked_(()=>{
    const p=props_(),key=key_(code),r=JSON.parse(p.getProperty(key)||'null');
    const now=Date.now();
    check_(r && !r.revoked && !r.done && r.root===root_() && now<r.expires &&
           now<r.challengeEnd && typeof challenge==='string' && /^[a-f0-9]{64}$/.test(challenge) &&
           hash_(challenge)===r.challengeHash);
    const session=secret_();
    delete r.challengeHash;
    delete r.challengeEnd;
    r.sessionHash=hash_(session);
    r.sessionEnd=Math.min(now+3600000,r.expires);
    p.setProperty(key,JSON.stringify(r));
    return session;
  });
}

// Editor-only actions. Review never signs, edits or clears a client for service.
function ownerAction_(ref,action){
  return locked_(()=>{
    const p=props_(),root=root_(),all=p.getProperties();
    const matches=Object.keys(all).filter(k=>/^invite_[a-f0-9]{64}$/.test(k))
      .map(k=>[k,JSON.parse(all[k])]).filter(([,r])=>r.root===root && r.ref===ref);
    check_(matches.length===1);
    const [key,r]=matches[0];
    if(action==='revoke'){
      r.revoked=true;
      delete r.challengeHash;
      delete r.sessionHash;
    }else{
      check_(r.done && r.review==='pending' && ['hold','reviewed'].includes(action));
      readPdf_(r);
      r.review=action;
      r.reviewedAt=Date.now();
      r.reviewedDigest=r.digest;
    }
    p.setProperty(key,JSON.stringify(r));
  });
}
function intake_(action,code,data,session){
  return locked_(()=>{
    const p=props_(),key=key_(code),r=JSON.parse(p.getProperty(key)||'null');
    check_(r && !r.revoked && typeof session==='string' && /^[a-f0-9]{64}$/.test(session) &&
           hash_(session)===r.sessionHash && r.root===root_());
    const now=Date.now(),today=Utilities.formatDate(new Date(now),'America/Indiana/Indianapolis','yyyy-MM-dd');
    if(r.portal)check_(r.environment===environment_());
    const receipt=()=>hash_(session+'|'+r.ref+'|'+r.digest);
    if(action==='copy'){
      check_(r.done && now<(r.copyEnd||r.done+900000) && data===receipt());
      check_(r.clientPdf && r.clientPdf!==r.pdf && r.clientDigest && r.clientDigest!==r.digest);
      const signed=r.finalized;
      return Utilities.base64Encode(readPdf_({root:r.root,folder:r.folder,
        pdf:signed?r.finalClient:r.clientPdf,digest:signed?r.finalClientHash:r.clientDigest}));
    }
    check_(now<r.sessionEnd && now<r.expires && today<=r.day);
    if(action==='start'){
      check_(!r.done);
      return {day:r.day,today,test:!r.live,minorAllowed:!!r.guardianFixture};
    }
    check_(action==='submit' && hash_(data.email)===r.emailHash);
    // This prototype has no mode for real clients. Only the generated fixture may be staged.
    const fixture=r.guardianFixture?GUARDIAN_:ADULT_;
    if(!r.live)for(const key of Object.keys(fixture)){
      if(!['appointment_date','client_date','guardian_date'].includes(key))check_(data[key]===fixture[key]);
    }
    const text=pdf_(data,r.day,today,r.ref,r.guardianFixture,true,!!r.live),digest=hash_(text);
    const client=pdf_(data,r.day,today,r.ref,r.guardianFixture,false,!!r.live),clientDigest=hash_(client);
    check_(clientDigest!==digest && !client.includes('/Subtype /Image'));
    const save=()=>p.setProperty(key,JSON.stringify(r));
    if(!r.digest){
      const ids=Drive.Files.generateIds({count:3,space:'drive'}).ids;
      check_(ids.length===3 && new Set(ids).size===3);
      Object.assign(r,{digest,clientDigest,folder:ids[0],pdf:ids[1],clientPdf:ids[2],
        templateHash:hash_(JSON.stringify([LAYOUT_,FIELDS_]))});
      save();
    }
    check_(digest===r.digest && clientDigest===r.clientDigest);
    if(!r.done){
      const folderName=r.portal?r.day+' — '+(data.last+', '+data.first).replace(/[\/]/g,'-').slice(0,120)+' — '+r.ref:null;
      ensure_(r.folder,r.root,FOLDER_,null,null,folderName);
      ensure_(r.pdf,r.folder,'application/pdf',digest,Utilities.newBlob(text,'application/pdf','Artist.pdf'),'Artist.pdf');
      ensure_(r.clientPdf,r.folder,'application/pdf',clientDigest,Utilities.newBlob(client,'application/pdf','Client.pdf'),'Client.pdf');
      if(r.portal)r.notice='pending';
      r.review='pending';
      r.done=Date.now();
      save();
      if(r.portal)notifyOwner_(r,save);
    }
    return {ok:true,test:!r.live,receipt:receipt(),ref:r.ref};
  });
}
// Only the bundled synthetic pixels use compression. Never decompress a submitted file.
function examplePhoto_(){
  const blob=Utilities.newBlob(Utilities.base64Decode(PIXELS_),'application/x-gzip','sample.gz');
  return Object.assign({},TEST_PHOTO_,{hex:Utilities.ungzip(blob).getDataAsString()});
}
// Editor-only smoke check. No user-supplied submissions.
function verifySandbox_(guardian=false){
  const code=hash_(Utilities.getUuid()+Utilities.getUuid());
  const today=Utilities.formatDate(new Date(),'America/Indiana/Indianapolis','yyyy-MM-dd');
  const d=Object.assign({},guardian?GUARDIAN_:ADULT_,{appointment_date:today,client_date:today,
    client_id:examplePhoto_(),client_signature:TEST_STROKES_});
  if(guardian)Object.assign(d,{guardian_id:d.client_id,guardian_date:today,
    guardian_signature:[[[50,170],[93,30],[80,160],[190,63],[185,134],[255,85],[403,120]]]});
  const challenge=issue_(code,d.email,today,guardian);
  const session=verify_(code,challenge);
  const r=intake_('submit',code,d,session);
  check_(intake_('submit',code,d,session).receipt===r.receipt);
  const download=intake_('copy',code,r.receipt,session);
  check_(download.startsWith('JVBER'));
  const record=JSON.parse(props_().getProperty(key_(code)));
  check_(record.digest!==record.clientDigest && record.pdf!==record.clientPdf);
  ownerAction_(r.ref,'hold');
  ownerAction_(r.ref,'revoke');
  props_().deleteProperty(key_(code));
}

// Advanced Drive handles metadata. Fetch media as raw bytes from Drive v3.
function readPdf_(r){
  owner_(r.folder,FOLDER_,r.root);
  check_(/^[A-Za-z0-9_-]+$/.test(r.pdf));
  check_(owner_(r.pdf,'application/pdf',r.folder).sha256Checksum===r.digest);
  let response;
  try {
    response=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+r.pdf+'?alt=media',{
      method:'get',headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},
      followRedirects:false,muteHttpExceptions:true
    });
  } catch (ignored) {
    throw new Error('Drive media request failed. Check authorization.');
  }
  const status=response.getResponseCode();
  if(status!==200)throw new Error('Drive media HTTP '+status);
  const bytes=response.getContent();
  check_(bytes.length>5 && bytes.slice(0,5).join(',')==='37,80,68,70,45' && hash_(bytes)===r.digest);
  return bytes;
}

// Editor only. A failed previous verifySandbox_ leaves its synthetic index entry.
// This diagnostic never returns document bytes or changes a client receipt.
function testStoredPdf(){
  const root=root_(),props=props_().getProperties();
  const records=Object.keys(props).filter(k=>/^invite_[a-f0-9]{64}$/.test(k))
    .map(k=>JSON.parse(props[k])).filter(r=>r.root===root && r.done && r.emailHash===hash_('sample@example.org'))
    .sort((a,b)=>b.done-a.done);
  if(!records.length)throw new Error('No retained synthetic record. Run testSyntheticCopy instead.');
  readPdf_(records[0]);
  console.log('PASS - private PDF downloaded and checksum matched.');
}

function testSyntheticCopy(){
  verifySandbox_();
  console.log('PASS - simulated verification, submission, duplicate check, download, hold and revocation.');
}

function testV4Guardian(){
  verifySandbox_(true);
  console.log('PASS - isolated guardian fixture, separate restricted PDFs and receipt.');
}
