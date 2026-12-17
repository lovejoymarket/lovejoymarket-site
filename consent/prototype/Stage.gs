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
function issue_(code,email,day){
  return locked_(()=>{
    const p=props_(),k=key_(code);
    check_(!p.getProperty(k)&&email==='sample@example.org');
    p.setProperty(k,JSON.stringify({root:root_(),day:date_(day),emailHash:hash_(email),
      expires:Date.now()+48*3600000,ref:Utilities.getUuid()}));
  });
}
function notification_(r){
  check_(/^[\w-]+$/.test(r.folder)&&/^[a-z0-9-]+$/.test(r.ref));
  const mailbox='hello@lovejoymarket.co';
  return {from:mailbox,to:mailbox,subject:'New consent record',
    body:r.ref+'\nhttps://drive.google.com/drive/folders/'+r.folder};
}
function ensure_(id,parent,type,digest,blob){
  const meta={id,parents:[parent],mimeType:type,name:blob?'Signed.pdf':'Synthetic '+id};
  // A timeout or conflict never allocates a replacement. Verify the reserved ID.
  try{Drive.Files.create(meta,blob||null);}catch(ignored){}
  const f=owner_(id,type,parent);
  check_(f.name===meta.name && (!blob||f.sha256Checksum===digest));
}
function intake_(action,code,data){
  return locked_(()=>{
    const p=props_(),key=key_(code),r=JSON.parse(p.getProperty(key)||'null');
    check_(r && r.root===root_());
    const now=Date.now(),today=Utilities.formatDate(new Date(now),'America/Indiana/Indianapolis','yyyy-MM-dd');
    if(action==='copy'){
      check_(r.done && now<r.done+900000 && data===r.receipt);
      return Utilities.base64Encode(readPdf_(r));
    }
    check_(now<r.expires && today<=r.day);
    if(action==='start'){
      check_(!r.done);
      return {day:r.day,today,test:true,minorAllowed:false};
    }
    check_(action==='submit' && hash_(data.email)===r.emailHash);
    // This prototype has no mode for real clients. Only the generated fixture may be staged.
    for(const key of Object.keys(ADULT_)){
      if(!['appointment_date','client_date','id_expiration'].includes(key))check_(data[key]===ADULT_[key]);
    }
    const text=pdf_(data,r.day,today,r.ref),digest=hash_(text);
    const save=()=>p.setProperty(key,JSON.stringify(r));
    if(!r.digest){
      const ids=Drive.Files.generateIds({count:2,space:'drive'}).ids;
      Object.assign(r,{digest,folder:ids[0],pdf:ids[1],receipt:Utilities.getUuid()+Utilities.getUuid()});
      save();
    }
    check_(digest===r.digest);
    if(!r.done){
      ensure_(r.folder,r.root,FOLDER_);
      ensure_(r.pdf,r.folder,'application/pdf',digest,Utilities.newBlob(text,'application/pdf','Signed.pdf'));
      notification_(r); // Construct and discard. No Gmail API call.
      r.done=Date.now();
      save();
    }
    return {ok:true,test:true,receipt:r.receipt,ref:r.ref};
  });
}
// Editor-only smoke check. One fixed synthetic adult, no user-supplied submissions.
function verifySandbox_(){
  const code=hash_(Utilities.getUuid()+Utilities.getUuid());
  const today=Utilities.formatDate(new Date(),'America/Indiana/Indianapolis','yyyy-MM-dd');
  const d=Object.assign({},ADULT_,{appointment_date:today,client_date:today,
    id_expiration:'2099-01-01',client_signature:[[[12,50],[130,120],[260,40]]]});
  issue_(code,d.email,today);
  const r=intake_('submit',code,d);
  check_(intake_('submit',code,d).receipt===r.receipt);
  check_(intake_('copy',code,r.receipt).startsWith('JVBER'));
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
  console.log('PASS - synthetic submission, duplicate check and receipt download.');
}
