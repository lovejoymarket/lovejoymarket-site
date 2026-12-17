// Dedicated, write-only intake. No file retrieval, mail or staff methods.
const RELEASE_=false;
function live_(){return RELEASE_ && props_().getProperty('MODE')==='approved-live';}
function productionRoot_(){
  const p=props_(),root=p.getProperty('PRIVATE_ROOT'),parent=p.getProperty('PRIVATE_PARENT');
  check_(live_() && root && parent && root!==p.getProperty('CANDIDATE'));
  check_(owner_(parent,FOLDER_).name==='LoveJoy Market');
  check_(owner_(root,FOLDER_,parent).name==='Tattoo Consent Forms');
  return root;
}
function today_(at=Date.now()){return Utilities.formatDate(new Date(at),'America/Indiana/Indianapolis','yyyy-MM-dd');}
function doGet(){
  try{
    root_();
    return HtmlService.createHtmlOutputFromFile('Form').addMetaTag('viewport','width=device-width, initial-scale=1').setTitle('LoveJoy Market • Tattoo consent');
  }catch(_){return HtmlService.createHtmlOutput('Digital consent is unavailable. Please ask Jessie for the paper form.');}
}
function throttle_(key,limit){
  const p=props_(),hour=Math.floor(Date.now()/3600000);
  const saved=JSON.parse(p.getProperty(key)||'{}');
  const count=saved.hour===hour?saved.count+1:1;
  check_(count<=limit);
  p.setProperty(key,JSON.stringify({hour,count}));
}
function beginForm(){
  try{return locked_(()=>{
    const p=props_(),now=Date.now(),root=root_();
    throttle_('formStarts',60);
    for(const [key,value] of Object.entries(p.getProperties())){
      if(/^intake_[a-f0-9]{64}$/.test(key)&&JSON.parse(value).expires<now)p.deleteProperty(key);
    }
    const token=secret_(),today=today_(now);
    p.setProperty('intake_'+hash_(token),JSON.stringify({root,live:live_(),now,expires:now+7200000}));
    return {token,today,day:today,test:!live_()};
  });}catch(_){return {denied:true};}
}
function submitForm(token,data,ack,trap){
  // Only fixed labels reach the private practice screen. Never log exception text.
  let stage='REQUEST';
  try{
    check_(typeof token==='string' && /^[0-9a-f]{64}$/.test(token) && trap==='' &&
      Array.isArray(ack)&&JSON.stringify(ack)===JSON.stringify(READINGS_));
    return locked_(()=>{
      stage='SESSION';
      const p=props_(),key='intake_'+hash_(token),r=JSON.parse(p.getProperty(key)||'null');
      check_(r && r.live===live_() && Date.now()-r.now>=15000 && Date.now()<r.expires);
      stage='SANDBOX';
      const root=root_();
      check_(r.root===root);
      if(r.done)return {ok:true};
      stage='RATE_LIMIT';
      throttle_('formAttempts',24);
      stage='DATES';
      // Only the synthetic fixture is dated at session start. Live dates stay strict.
      const day=date_(data.appointment_date),today=r.live?today_():today_(r.now);
      check_(data.client_date===today && (r.live?day>=today:day===today));
      if(!r.live){
        stage='SAMPLE_ANSWERS';
        for(const k of Object.keys(ADULT_)){
          if(!['appointment_date','client_date'].includes(k))check_(data[k]===ADULT_[k]);
        }
      }
      stage='SIGNATURE';
      stroke_(data.client_signature);
      stage='IMAGE';
      photo_(data.client_id);
      if(!r.live){
        stage='SAMPLE_IMAGE';
        data.client_id=examplePhoto_();
        photo_(data.client_id);
      }
      stage='VALIDATION';
      validate_(data,day,today,false);
      stage='PDF_RENDER';
      const ref=r.ref||Utilities.getUuid();
      const doc=pdf_(data,day,today,ref,false,true,r.live);
      if(!r.live)check_((doc.match(/\/Type \/Page /g)||[]).length===2 && doc.includes('/Subtype /Image'));
      stage='PDF_CHECKSUM';
      const digest=hash_(doc);
      if(!r.digest){
        stage='DRIVE_IDS';
        const ids=Drive.Files.generateIds({count:2,space:'drive'}).ids;
        check_(ids.length===2 && ids[0]!==ids[1]);
        Object.assign(r,{ref,digest,folder:ids[0],pdf:ids[1]});
        stage='RESERVATION';
        p.setProperty(key,JSON.stringify(r));
      }
      stage='RETRY_CHECKSUM';
      check_(digest===r.digest);
      const name=day+' — '+(data.last+', '+data.first).replace(/[/]/g,'-').slice(0,120)+' — '+ref;
      stage='FOLDER_WRITE';
      ensure_(r.folder,root,FOLDER_,null,null,name);
      stage='PDF_WRITE';
      ensure_(r.pdf,r.folder,'application/pdf',digest,Utilities.newBlob(doc,'application/pdf','Artist.pdf'),'Artist.pdf');
      stage='VERIFY_STORAGE';
      check_(root_()===root);
      owner_(r.folder,FOLDER_,root);
      stage='COMPLETE';
      p.setProperty(key,JSON.stringify({root,live:r.live,now:r.now,expires:r.expires,done:true}));
      return {ok:true};
    });
  }catch(_){return RELEASE_?{denied:true}:{denied:true,stage};}
}
