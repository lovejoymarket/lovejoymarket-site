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
function today_(){return Utilities.formatDate(new Date(Date.now()),'America/Indiana/Indianapolis','yyyy-MM-dd');}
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
    const token=secret_(),today=today_();
    p.setProperty('intake_'+hash_(token),JSON.stringify({root,live:live_(),now,expires:now+7200000}));
    return {token,today,day:today,test:!live_()};
  });}catch(_){return {denied:true};}
}
function submitForm(token,data,ack,trap){
  try{
    check_(typeof token==='string' && /^[0-9a-f]{64}$/.test(token) && trap==='' &&
      Array.isArray(ack)&&JSON.stringify(ack)===JSON.stringify(READINGS_));
    return locked_(()=>{
      const p=props_(),key='intake_'+hash_(token),r=JSON.parse(p.getProperty(key)||'null');
      check_(r && r.live===live_() && Date.now()-r.now>=15000 && Date.now()<r.expires);
      const root=root_();
      check_(r.root===root);
      if(r.done)return {ok:true};
      throttle_('formAttempts',24);
      const day=date_(data.appointment_date),today=today_();
      if(!r.live){
        for(const k of Object.keys(ADULT_)){
          if(!['appointment_date','client_date'].includes(k))check_(data[k]===ADULT_[k]);
        }
        check_(day===today);
        photo_(data.client_id);
        data.client_id=examplePhoto_();
      }
      const ref=r.ref||Utilities.getUuid();
      const doc=pdf_(data,day,today,ref,false,true,r.live),digest=hash_(doc);
      if(!r.digest){
        const ids=Drive.Files.generateIds({count:2,space:'drive'}).ids;
        check_(ids.length===2 && ids[0]!==ids[1]);
        Object.assign(r,{ref,digest,folder:ids[0],pdf:ids[1]});
        p.setProperty(key,JSON.stringify(r));
      }
      check_(digest===r.digest);
      const name=day+' — '+(data.last+', '+data.first).replace(/[/]/g,'-').slice(0,120)+' — '+ref;
      ensure_(r.folder,root,FOLDER_,null,null,name);
      ensure_(r.pdf,r.folder,'application/pdf',digest,Utilities.newBlob(doc,'application/pdf','Artist.pdf'),'Artist.pdf');
      check_(root_()===root);
      owner_(r.folder,FOLDER_,root);
      p.setProperty(key,JSON.stringify({root,live:r.live,now:r.now,expires:r.expires,done:true}));
      return {ok:true};
    });
  }catch(_){return {denied:true};}
}
