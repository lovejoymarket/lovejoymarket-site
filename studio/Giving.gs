// Only giftRequest_ is routed from doPost, under the existing script lock.
// The default mode does not read the registry or contact a mail provider.
const giftHeaders_=['Certificate hash','Purchaser email delivery','Recipient name',
  'Recipient email','Gift sender','Gift delivery status','Gift delivery timestamp',
  'Delivery errors','Provider message ID'];
const giftFrom_='hello@lovejoymarket.co';

function giftBook_(props){
  const id=props.getProperty('GIFT_BOOK_ID');
  check_(id);
  return SpreadsheetApp.openById(id);
}

// Editor only, after approval. Never modify the registry or existing tabs.
function setupGiftTracking(){
  const book=giftBook_(PropertiesService.getScriptProperties());
  if(!book.getSheetByName('Gift Delivery')){
    book.insertSheet('Gift Delivery').appendRow(giftHeaders_);
  }
}

function giftRecord_(props,id,hours){
  const book=giftBook_(props);
  const registry=book.getSheetByName('Certificate Registry');
  const map=JSON.parse(props.getProperty('GIFT_HEADERS'));
  const names=['id','hours','link','purchaser','paid','eligible','unused'].map(k=>map[k]);
  check_(new Set(names).size===names.length);
  const headers=registry.getRange(1,1,1,registry.getLastColumn()).getValues()[0];
  const column=k=>{
    const i=headers.indexOf(map[k]);
    check_(map[k] && i>=0 && headers.lastIndexOf(map[k])===i);
    return i+1;
  };
  const ids=registry.getRange(2,column('id'),registry.getLastRow()-1,1).getValues().flat();
  const index=ids.indexOf(id);
  check_(index>=0 && ids.lastIndexOf(id)===index);
  const read=k=>registry.getRange(index+2,column(k)).getValue();
  const link='https://lovejoymarket.co/certificate-reveal.html#'+id;
  check_(Number(read('hours'))===hours && read('link')===link);
  const sheet=book.getSheetByName('Gift Delivery');
  check_(sheet.getRange(1,1,1,giftHeaders_.length).getValues()[0].join('|')===giftHeaders_.join('|'));
  const key=hash_(id);
  const keys=sheet.getRange(1,1,sheet.getLastRow(),1).getValues().flat();
  const row=keys.indexOf(key)+1;
  check_(row===keys.lastIndexOf(key)+1);
  if(row && sheet.getRange(row,3,1,7).getValues()[0].some(x=>x!==''))return {locked:true};
  // Explicit allowed states. No inference from the existence of a link.
  const matches=k=>Object.prototype.hasOwnProperty.call(map,k+'Value') && map[k+'Value']!=='' && read(k)===map[k+'Value'];
  if(!matches('paid') || !matches('unused') || !matches('eligible'))return {locked:true};
  const owner=read('purchaser');
  check_(giftAddress_(owner));
  return {key,sheet,row:row||sheet.getLastRow()+1,owner,link,hours};
}

function giftAddress_(value){
  return typeof value==='string' && value.length<=254 &&
    /^[a-z0-9][a-z0-9._%+\x27-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value) &&
    !value.includes('..') && !value.includes('.@');
}

function giftRequest_(f){
  const props=PropertiesService.getScriptProperties();
  const state=s=>({ok:true,state:s});
  if(props.getProperty('GIFT_MODE')!=='approved-live')return state('paused');
  check_(typeof f.id==='string' && /^[a-f0-9]{48}$/.test(f.id));
  const hours=giftPool[hash_(f.id)];
  check_([1,3,6].includes(hours));
  const record=giftRecord_(props,f.id,hours);
  if(record.locked)return state('locked');
  if(f.action==='status'){
    checkGiftSender();
    return state('ready');
  }
  check_(giftAddress_(f.email) && f.email===f.confirmEmail);
  for(const [name,max] of [['first',60],['sender',80],['message',500]]){
    const v=f[name];
    check_(typeof v==='string' && v.length<=max && v===v.trim() &&
      !/[\x00-\x09\x0b-\x1f]/.test(v));
    if(name!=='message')check_(v && !/[\n\r]/.test(v));
  }
  const {key,owner,sheet,row}=record;
  const binding=hash_(JSON.stringify([key,owner,f.first,f.email,f.sender,f.message]));
  const prop='gift-'+key, now=Date.now();
  const auth=JSON.parse(props.getProperty(prop)||'{}');
  if(f.action==='code'){
    const hour=Math.floor(now/3600000);
    const total=JSON.parse(props.getProperty('gift-limit')||'{}');
    const count=auth.hour===hour?auth.count:0, all=total.hour===hour?total.count:0;
    if(now-auth.time<60000 || count>=4 || all>=24)return state('wait');
    checkGiftSender();
    const code=hash_(Utilities.getUuid()+Utilities.getUuid()).slice(0,10);
    props.setProperty('gift-limit',JSON.stringify({hour,count:all+1}));
    props.setProperty(prop,JSON.stringify({time:now,hour,count:count+1,tries:0,
      proof:hash_(binding+code)}));
    giftMail_(owner,'Confirm your LoveJoy gift',
      'Your code to send your gift to '+f.email+' is '+code+
      '. It expires in 10 minutes. Never share this code. If you did not request this, ignore this email.');
    return state('code');
  }
  check_(f.action==='send' && f.approved===true);
  if(!auth.proof || now-auth.time>=600000 || auth.tries>=5)return state('invalid');
  auth.tries++;
  props.setProperty(prop,JSON.stringify(auth));
  if(typeof f.code!=='string' || hash_(binding+f.code)!==auth.proof)return state('invalid');
  checkGiftSender();
  const email=giftContent_(record,f);
  // Reserve before making a non-idempotent call. Never retry uncertain outcomes.
  const literal=s=>/^[=+@-]/.test(s)?"'"+s:s;
  sheet.getRange(row,1).setValue(key);
  sheet.getRange(row,3,1,4).setValues([[literal(f.first),f.email,literal(f.sender),'PENDING']]);
  SpreadsheetApp.flush();
  props.deleteProperty(prop);
  try{
    const receipt=giftMail_(f.email,'A little something for you | LoveJoy Market',email.text,email.html);
    sheet.getRange(row,6,1,4).setValues([['ACCEPTED',new Date(),'',receipt]]);
    SpreadsheetApp.flush();
    return state('accepted');
  }catch(err){
    sheet.getRange(row,6).setValue('REVIEW');
    sheet.getRange(row,8).setValue('Unconfirmed. Check Sent and bounces before any manual action.');
    SpreadsheetApp.flush();
    return state('review');
  }
}

function checkGiftSender(){
  const alias=Gmail.Users.Settings.SendAs.get('me',giftFrom_);
  const smtp=alias.smtpMsa;
  check_(alias.sendAsEmail===giftFrom_ && alias.verificationStatus==='accepted' &&
    smtp && /^(smtp|smtppro)\.zoho\.com$/.test(smtp.host) &&
    ['ssl','starttls'].includes(smtp.securityMode));
}

function giftContent_(record,f){
  const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const retail={1:100,3:250,6:500}[record.hours];
  const details=record.hours+'-hour tattoo session · $'+retail+' regular value';
  const terms=Date.now()<studio.credit ?
    'Includes a 20-minute consultation. Complete by February 28, 2027. From March 1, only the unused amount paid becomes credit toward regular pricing.' :
    'The original promotion has ended. Only the unused amount paid is credit toward regular tattoo pricing.';
  const lines=['Hi '+f.first+' ♡ A gift from '+f.sender,f.message,details,terms].filter(Boolean);
  const greeting=lines.map(escape).join('\n\n').replace(/\n/g,'<br>');
  return {html:giftTemplate_.replace('{{link}}',record.link).replace('{{greeting}}',()=>greeting),
    text:lines.join('\n\n')+'\n\nUnwrap your gift ♡\n'+record.link+
      '\nOne client, one redemption. Opening won’t redeem it. Appointments require confirmation.'};
}

// Gmail advanced service sends raw MIME through the verified external Zoho alias.
function giftMail_(to,subject,text,html){
  check_(giftAddress_(to));
  const boundary='lj_'+Utilities.getUuid();
  const folded=s=>s.match(/.{1,76}/g).join('\r\n');
  const parts=['From: LoveJoy Market <'+giftFrom_+'>','To: '+to,'Subject: '+subject,
    'MIME-Version: 1.0','Content-Type: multipart/related; boundary="'+boundary+'"',''];
  function part(type,encoded,extra=[]){
    parts.push('--'+boundary,'Content-Type: '+type,...extra,'Content-Transfer-Encoding: base64','',folded(encoded));
  }
  if(html){
    part('text/html; charset=UTF-8',Utilities.base64Encode(html,Utilities.Charset.UTF_8));
    part('image/gif',giftGif_,['Content-ID: <gift@lovejoymarket.co>','Content-Disposition: inline']);
  }else part('text/plain; charset=UTF-8',Utilities.base64Encode(text,Utilities.Charset.UTF_8));
  parts.push('--'+boundary+'--','');
  const result=Gmail.Users.Messages.send({raw:Utilities.base64EncodeWebSafe(parts.join('\r\n'))},'me');
  check_(result && result.id);
  return result.id;
}
