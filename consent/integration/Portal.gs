// Standalone consent project only. A production build and private switches are both required.
const RELEASE_ALLOWED_=false;
function live_(){
  return RELEASE_ALLOWED_ && props_().getProperty('MODE')==='approved-live';
}
function environment_(){
  if(live_())return 'live';
  check_(props_().getProperty('MODE')==='synthetic-only');
  return 'test';
}
function ownerOnly_(){
  const owner=props_().getProperty('OWNER_ACCOUNT');
  check_(owner && Session.getActiveUser().getEmail()===owner &&
    Session.getEffectiveUser().getEmail()===owner);
}
function productionRoot_(){
  const p=props_(),id=p.getProperty('PRIVATE_ROOT'),parent=p.getProperty('PRIVATE_PARENT');
  check_(live_() && id && parent && id!==p.getProperty('CANDIDATE'));
  check_(owner_(parent,FOLDER_).name==='LoveJoy Market');
  check_(owner_(id,FOLDER_,parent).name==='Tattoo Consent Forms');
  return id;
}
function doGet(e){
  try{
    const staff=e.parameter.view==='artist';
    if(environment_()==='test'||staff)ownerOnly_();
    return HtmlService.createHtmlOutputFromFile(staff?'Artist':'Client')
      .addMetaTag('viewport','width=device-width, initial-scale=1').setTitle('LoveJoy Market • Private paperwork');
  }catch(_){return HtmlService.createHtmlOutput('Private paperwork is unavailable. Please contact Jessie.');}
}
function localDay_(){
  return Utilities.formatDate(new Date(Date.now()),'America/Indiana/Indianapolis','yyyy-MM-dd');
}
function authorized_(r){
  check_(r && r.portal && r.environment===environment_() && r.live===live_() && !r.revoked);
}
function newInvite_(email,day,code){
  check_(date_(day)>=localDay_() && typeof email==='string' && email.length<=254 &&
    /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$/.test(email));
  check_(live_()||email===ADULT_.email);
  const key=key_(code),p=props_();
  check_(!p.getProperty(key));
  const r={portal:true,environment:environment_(),live:live_(),root:root_(),day,
    ref:Utilities.getUuid(),emailHash:hash_(email.toLowerCase()),expires:Date.now()+48*3600000,
    guardianFixture:false};
  p.setProperty(key,JSON.stringify(r));
  return r.ref;
}
function records_(){
  const all=props_().getProperties(),env=environment_();
  return Object.keys(all).filter(k=>/^invite_[a-f0-9]{64}$/.test(k))
    .map(k=>[k,JSON.parse(all[k])]).filter(([,r])=>r.portal && r.environment===env);
}
function gate_(code,pin){
  return locked_(()=>{
    const p=props_(),key=key_(code),r=JSON.parse(p.getProperty(key)||'null');
    authorized_(r);
    const now=Date.now();
    check_((r.done ? r.finalized && r.copyOnly : r.expires>now && r.day>=localDay_()) &&
      r.challengeEnd>now &&
      r.attempts<5 && typeof pin==='string' && /^\d{8}$/.test(pin));
    if(hash_(r.salt+pin)!==r.challengeHash){
      r.attempts++;
      p.setProperty(key,JSON.stringify(r));
      throw Error('Denied');
    }
    check_(root_()===r.root);
    delete r.challengeHash;delete r.challengeEnd;delete r.salt;
    const session=secret_();
    r.sessionHash=hash_(session);
    if(r.done){
      delete r.copyOnly;
      r.copyEnd=now+900000;
      r.sessionEnd=now;
      p.setProperty(key,JSON.stringify(r));
      return {session,download:true,ref:r.ref,test:!r.live,receipt:hash_(session+'|'+r.ref+'|'+r.digest)};
    }
    r.sessionEnd=Math.min(r.expires,now+3600000);
    p.setProperty(key,JSON.stringify(r));
    return {session,day:r.day,today:localDay_(),minorAllowed:false,test:!r.live};
  });
}
// Only two RPCs. Never return exceptions, Drive IDs, folder URLs or account data to clients.
function clientRequest(action,code,auth,payload){
  try{
    if(environment_()==='test')ownerOnly_();
    if(action==='verify')return gate_(code,auth);
    check_(action==='submit'||action==='copy');
    const r=JSON.parse(props_().getProperty(key_(code))||'null');
    authorized_(r);
    if(action==='submit'){
      check_(payload && typeof payload.email==='string');
      payload.email=payload.email.trim().toLowerCase();
    }
    return intake_(action,code,payload,auth);
  }catch(_){return {denied:true};}
}
function notifyOwner_(r,save){
  const message=notification_(r);
  if(!live_()||props_().getProperty('OWNER_NOTICE')!=='approved'){
    r.notice='mock';save();return;
  }
  // Reserve the send before calling Gmail. Unknown results need manual reconciliation.
  if(r.notice!=='pending')return;
  r.notice='check Sent';save();
  try{
    const raw=['From: '+message.from,'To: '+message.to,'Subject: '+message.subject,
      'Content-Type: text/plain; charset=UTF-8','',message.body].join('\r\n');
    const result=UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
      method:'post',headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},
      followRedirects:false,muteHttpExceptions:true,contentType:'application/json',
      payload:JSON.stringify({raw:Utilities.base64EncodeWebSafe(raw)})});
    if(result.getResponseCode()===200 && JSON.parse(result.getContentText()).id){
      r.notice='accepted';save();
    }
  }catch(_){ /* Never retry an uncertain send. */ }
}
function artistRequest(action,ref,args){
  try{
    ownerOnly_();
    return locked_(()=>{
      environment_();
      if(action==='invite'){
        const base=props_().getProperty('CONSENT_URL');
        check_(base && /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/(dev|exec)$/.test(base));
        return {ref:newInvite_(args.email,args.day,args.code),link:base+'#'+args.code};
      }
      const rows=records_();
      if(action==='list')return {test:!live_(),today:localDay_(),rows:rows.map(([,r])=>({
        artistUrl:r.done && r.review==='pending' && /^[A-Za-z0-9_-]+$/.test(r.pdf)
          ?'https://drive.google.com/file/d/'+r.pdf+'/view':null,
        ref:r.ref,day:r.day,notice:r.notice||'',revoked:!!r.revoked,state:r.review||(r.revoked?'revoked':null)||
          (r.expires<=Date.now()?'expired':'invited')}))};
      const [key,r]=rows.find(([,entry])=>entry.ref===ref);
      const save=()=>props_().setProperty(key,JSON.stringify(r));
      if(action==='revoke'){
        r.revoked=true;delete r.sessionHash;delete r.challengeHash;save();return {ok:true};
      }
      if(action==='downloadPin'){
        authorized_(r);
        check_(r.finalized && r.root===root_() && /^\d{8}$/.test(args.pin));
        r.copyOnly=true;
      }
      if(action==='pin'||action==='downloadPin'){
        authorized_(r);
        if(action==='pin')check_(!r.done && r.expires>Date.now() && r.day>=localDay_() && /^\d{8}$/.test(args.pin));
        delete r.sessionHash;
        r.salt=secret_();r.challengeHash=hash_(r.salt+args.pin);
        r.attempts=0;r.challengeEnd=Date.now()+600000;save();return {ok:true};
      }
      check_(r.done && r.root===root_());
      if(action==='open'){
        check_(!r.finalized);
        const pdf=Utilities.base64Encode(readPdf_(r)),ticket=secret_();
        r.activeReview={hash:hash_(ticket),digest:r.digest};
        save();
        return {pdf,ticket,digest:r.digest};
      }
      check_(args.digest===r.digest && !r.finalized);
      if(action==='hold'){
        check_(!r.finalArtist);
        delete r.activeReview;delete r.reviewedAt;
        r.review='hold';r.heldAt=Date.now();save();return {ok:true};
      }
      const review=r.activeReview;
      check_(review && review.digest===r.digest && typeof args.ticket==='string' &&
        hash_(args.ticket)===review.hash && args.checked===true);
      if(action==='acknowledge'){
        review.confirmed=true;r.reviewedAt=Date.now();save();return {ok:true};
      }
      check_(action==='sign' && review.confirmed===true && r.day===localDay_());
      finalize_(r,args.paths,save);
      return {ok:true};
    });
  }catch(_){return {denied:true};}
}
