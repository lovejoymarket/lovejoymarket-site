// V8. Bundle with studio-rules.js and gift-pool.js. Only guestbook submissions write to a private review sheet. No event writes.
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function check_(ok) { if (!ok) throw Error('invalid'); }
function busy_(fresh) {
  const id=PropertiesService.getScriptProperties().getProperty('STUDIO_CALENDAR_ID');
  check_(id);
  const cache=CacheService.getScriptCache();
  const cached=cache.get('spring27');
  if(!fresh && cached) return JSON.parse(cached);
  const first=Date.parse(studio.first+'T00:00:00'+studio.offset(studio.first));
  const last=Date.parse(studio.last+'T00:00:00'+studio.offset(studio.last))+86400000;
  // Use contiguous half-open UTC ranges. Cache only after all requests succeed.
  const windowMs=28*86400000;
  const busy=[];
  for(let from=first;from<last;from+=windowMs){
    const to=Math.min(last,from+windowMs);
    const result=Calendar.Freebusy.query({items:[{id}],timeMin:new Date(from).toISOString(),
      timeMax:new Date(to).toISOString(),timeZone:'America/Indiana/Indianapolis'});
    const calendar=result.calendars[id];
    check_(calendar && !calendar.errors?.length && Array.isArray(calendar.busy));
    const blocks=calendar.busy.map(item=>{
      const a=Math.max(from,Date.parse(item.start)),b=Math.min(to,Date.parse(item.end));
      check_(a<b);return [a,b];
    }).sort((a,b)=>a[0]-b[0]);
    // A block spanning two requests should appear just once.
    for(const [a,b] of blocks){
      const previous=busy[busy.length-1];
      if(previous && previous[1]>=a)previous[1]=Math.max(previous[1],b);
      else busy.push([a,b]);
    }
  }
  cache.put('spring27',JSON.stringify(busy),30);
  return busy;
}
function doGet(e){
  if(e && e.parameter && e.parameter.action==='reviews'){
    try{return json_({ok:true,reviews:publicReviews_()});}catch(err){return json_({ok:false});}
  }
  // Only publish eligible starts. Raw FreeBusy intervals stay inside Apps Script.
  try{
    const busy=busy_(false), open={1:[],3:[],6:[]}, now=Date.now();
    for(let t=Date.parse(studio.first);t<=Date.parse(studio.last);t+=86400000){
      const day=new Date(t).toISOString().slice(0,10);
      for(const h of [1,3,6])open[h].push(...studio.starts(day,h,busy,now));
    }
    return json_({ok:true,open});
  }
  catch(e){return json_({ok:false});}
}
function hash_(s){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8)
    .map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
}
function photos_(images,tattoo,limit=5){
  check_(Array.isArray(images) && images.length<=limit+(tattoo?1:0));
  const counts={reference:0,placement:0};
  return images.map(({role,data})=>{
    check_(role==='reference'||(tattoo&&role==='placement'));
    check_(++counts[role]<=(role==='placement'?1:limit));
    check_(typeof data==='string' && data.length<=2800000 && data.length%4===0 && !/[^A-Za-z0-9+/=]/.test(data));
    const bytes=Utilities.base64Decode(data);
    check_(bytes.length>=100 && bytes.length<=2100000 && bytes[0]===-1 && bytes[1]===-40 &&
      bytes[2]===-1 && bytes[bytes.length-2]===-1 && bytes[bytes.length-1]===-39);
    // Browser canvas emits baseline JPEG. Require valid frame dimensions and scan.
    let frame=false,scan=false;
    const size=i=>(bytes[i]&255)*256+(bytes[i+1]&255);
    for(let i=2;i<bytes.length-4;){
      check_(bytes[i]===-1);
      const marker=bytes[i+1]&255,len=size(i+2);
      check_(len>=2 && i+2+len<bytes.length);
      if(marker===192||marker===194){
        check_(len>=11 && size(i+5)>0 && size(i+5)<=1920 && size(i+7)>0 && size(i+7)<=1920);
        frame=true;
      }
      if(marker===218){scan=true;break;}
      i+=len+2;
    }
    check_(frame && scan);
    return Utilities.newBlob(bytes,'image/jpeg',role+'-'+counts[role]+'.jpg');
  });
}
function verify_(kind,f){
  const tattoo='name email session placement size availability guest idea booking_acknowledged guests_acknowledged policies_acknowledged';
  const collab='name email collaboration_type role pitch budget acknowledgment';
  const specs={
    'market-application-featured-artist':['Featured artist','name email phone dates bio work pieces installation signature signed_on terms'],
    'market-application-guest-tattoo':['Guest tattoo artist','name working email phone shop dates style format promotion eligibility permit training insurance documents supplies queue records station fee due payment emergency emergency_phone signature signed_on terms'],
    'market-application-workshop':['Workshop or space rental','organization name email phone dates attendance activity schedule equipment supplies regulated signature signed_on terms'],

    'tattoo-inquiry':['Traditional tattoo',tattoo],
    'certificate-booking':['Certificate tattoo',tattoo+' certificate original_hours'],
    'tattoo-party-inquiry':['Tattoo party','host_name email phone party_type preferred_date age_ack policy_ack'],
    'holiday-certificates':['Certificate help','name email terms'],
    'events-private':['Private event','name email event_type guests concept'],
    'events-collaborate':['Collaboration',collab],
    'market-application-partner':['Market partner',collab],
    'market-application-vendor':['Market vendor','name business email offerings'],
    gallery:['Gallery','name email type face permission']
  };
  check_(Object.prototype.hasOwnProperty.call(specs,kind) && !f.company_url);
  const [title,keys]=specs[kind];
  check_(JSON.stringify(f).length<=30000 && Object.keys(f).every(k=>/^[a-z_]{1,40}$/.test(k)&&typeof f[k]==='string'&&f[k].length<=8000));
  function requireFields(keys){check_(keys.split(' ').every(k=>f[k]?.trim()));}
  requireFields(keys);
  if(keys.endsWith(' signed_on terms'))check_(f.terms==='on');
  check_(f.email.length<=200 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(f.email));
  if(keys===collab){
    check_(f.acknowledgment==='on');
    f.collaboration_type.split(', ').forEach(branch=>{
      check_(['event','project'].includes(branch));
      requireFields(branch==='event'?'event_name event_type event_timing event_location event_role event_experience':'project_type project_timing project_location project_role project_deliverables project_usage');
    });
  }
  if(kind==='gallery')check_(f.permission==='on');
  if(kind==='holiday-certificates')check_(f.terms==='on');
  if(kind==='tattoo-party-inquiry')check_(f.age_ack==='yes'&&f.policy_ack==='yes');
  if(keys.startsWith(tattoo)){
    const h=studio.hours[f.session];
    check_(([1,3,6].includes(h)||f.session==='unsure') && ['none','adult','child'].includes(f.guest));
    check_([f.booking_acknowledged,f.guests_acknowledged,f.policies_acknowledged].every(v=>v==='yes'));
    if(kind==='certificate-booking'){
      const hours=giftPool[hash_(f.certificate)];
      check_(hours && hours===Number(f.original_hours) && (Date.now()>=studio.credit||hours===h));
    }
    const provisional=f.session==='unsure';
    const requested=provisional?f.provisional_requested:f.requested, alternate=provisional?f.provisional_alternate:f.alternate;
    check_(!(provisional?f.requested||f.alternate:f.provisional_requested||f.provisional_alternate));
    verifyStarts_(requested,alternate,h||1,kind==='certificate-booking'&&Date.now()<studio.credit?studio.promoLast:studio.last);

  }
  if(kind==='holiday-certificates'){
    const h={'1 hour':1,'3 hours':3,'6 hours':6,'Help me choose':1}[f.session];
    check_(h);
    verifyStarts_(f.provisional_requested,f.provisional_alternate,h,Date.now()<studio.credit?studio.promoLast:studio.last);
  }
  if(kind==='tattoo-party-inquiry'||kind==='events-private'){
    const party=kind==='tattoo-party-inquiry',dates=party?[f.preferred_date,f.backup_date].filter(Boolean):[f.date].filter(Boolean);
    if(dates.length){
      const busy=busy_(true);
      const current=Utilities.formatDate(new Date(),'America/Indiana/Indianapolis','yyyy-MM-dd');
      const min=party?new Date(Date.parse(current)+30*86400000).toISOString().slice(0,10):current;
      check_(new Set(dates).size===dates.length);
      for(const d of dates)if(d<min||!studio.starts(d,1,busy).length)throw Error('busy');
    }
  }
  return title;
}
function verifyStarts_(requested,alternate,h,last){
  check_(requested&&(!alternate||alternate!==requested));
  const busy=busy_(true);
  for(const stamp of [requested,alternate].filter(Boolean)){
    check_(/^\d{13}$/.test(stamp)&&Number.isSafeInteger(+stamp));
    const day=Utilities.formatDate(new Date(+stamp),'America/Indiana/Indianapolis','yyyy-MM-dd');
    if(day>last||!studio.starts(day,h,busy).includes(+stamp))throw Error('busy');
  }
}
function doPost(e){
  const lock=LockService.getScriptLock();
  try{
    check_(e.postData.contents.length<=12100000 && e.contentLength<=12100000);
    const request=JSON.parse(e.postData.contents);
    const {requestId,started,kind,fields:f,images}=request;
    if(kind==='gift-delivery'){
      check_(e.postData.contents.length<=6000 && lock.tryLock(3000));
      return json_(giftRequest_(f));
    }
    check_(/^[a-f0-9-]{36}$/.test(requestId) && Number.isFinite(started) && Date.now()-started>=1500);
    check_(lock.tryLock(3000));
    const cache=CacheService.getScriptCache();
    if(kind==='guestbook-review')return json_(saveReview_(requestId,f,cache));
    if(kind==='tattoo-consent')return json_(consentIntake_(request,cache));
    const key='sent-'+hash_(requestId+JSON.stringify(f));
    if(cache.get(key))return json_({ok:true,requestId});
    const rate='rate-'+hash_(String(f.email).toLowerCase());
    const count=Number(cache.get(rate)||0),globalCount=Number(cache.get('total')||0);
    check_(count<4 && globalCount<30 && MailApp.getRemainingDailyQuota()>0);
    const title=verify_(kind,f);
    const guest=kind==='market-application-guest-tattoo';
    if(guest){
      check_(['eligibility','permit','training','insurance'].every(key=>f[key]==='on'));
      check_(f.portfolio?.trim()||images.length>=4);
    }
    if(kind==='market-application-featured-artist')check_(images.length>0);
    const limit=guest?8:kind==='market-application-featured-artist'?11:5;
    const attachments=photos_(images,['tattoo-party-inquiry','tattoo-inquiry','certificate-booking'].includes(kind),limit);
    check_(kind!=='gallery'||attachments.length);
    const lines=Object.keys(f).filter(k=>f[k]&&k!=='company_url').map(k=>{
      const value=['requested','alternate'].includes(k)?Utilities.formatDate(new Date(+f[k]),'America/Indiana/Indianapolis','d MMM yyyy h:mm a')+' ET':
        ['preferred_date','backup_date','promo_launch'].includes(k) && /^\d{4}-\d{2}-\d{2}$/.test(f[k]) ? f[k].split('-').reverse().join('/') : f[k];
      return k.replace(/_/g,' ')+': '+value;
    });
    if(kind==='certificate-booking')lines.unshift('Verify payment and redemption privately. '+(Date.now()<studio.credit?'Promotional request':'Paid credit only'));
    cache.put(rate,String(count+1),600);cache.put('total',String(globalCount+1),600);
    MailApp.sendEmail({to:'hello@lovejoymarket.co',replyTo:f.email,subject:'LoveJoy | '+title+' inquiry',
      body:lines.join('\n\n'),attachments});
    cache.put(key,'yes',21600);
    return json_({ok:true,requestId});
  }catch(err){return json_({ok:false,error:err.message==='busy'?'busy':'unconfirmed'});}
  finally{if(lock.hasLock())lock.releaseLock();}
}

// Run once in the Apps Script editor, never from the public web app.
function authorizeStudio() {
  busy_(true);
  check_(MailApp.getRemainingDailyQuota()>0);
  console.log('Calendar FreeBusy and email quota checks passed. No message sent.');
}

// Guestbook moderation. The public endpoint only exposes explicitly approved,
// consented review fields; private feedback and internal IDs never leave the sheet.
const reviewColumns=['Request ID','Received','Moderation','Display name','Experience','Rating','Public review','Private feedback','Public consent'];
function reviewSheet_(){
  const id=PropertiesService.getScriptProperties().getProperty('STUDIO_REVIEWS_SHEET_ID');
  check_(id);
  const sheet=SpreadsheetApp.openById(id).getSheetByName('Reviews');
  check_(sheet && sheet.getLastRow()>=1);
  // Fail closed if columns move, so private answers can never shift into the public field.
  const header=sheet.getRange(1,1,1,reviewColumns.length).getDisplayValues()[0];
  check_(reviewColumns.every((name,index)=>name===header[index]));
  return sheet;
}
function reviewFields_(f){
  check_(f && typeof f==='object' && !Array.isArray(f) && !f.company_url);
  check_(f.consent==='on' && typeof f.rating==='string' && /^[1-5]$/.test(f.rating));
  const name=typeof f.displayName==='string'?f.displayName.trim():'';
  const review=typeof f.review==='string'?f.review.trim():'';
  const feedback=typeof f.feedback==='string'?f.feedback.trim():'';
  const rating=Number(f.rating);
  check_(name.length>0 && name.length<=60 && review.length>0 && review.length<=1200 && feedback.length<=600);
  check_(Number.isInteger(rating)&&rating>=1&&rating<=5);
  check_(['Tattoo appointment','Market','Pop-up','Event','Workshop','Event or workshop','Other'].includes(f.experience));
  return {name,review,feedback,rating,experience:f.experience};
}
function sheetText_(value){return "'"+value;} // keep untrusted text from becoming a spreadsheet formula
function saveReview_(requestId,f,cache){
  const item=reviewFields_(f), sheet=reviewSheet_();
  const existing=sheet.getLastRow()>1 && sheet.getRange(2,1,sheet.getLastRow()-1,1).createTextFinder(requestId).matchEntireCell(true).findNext();
  if(existing)return {ok:true,requestId};
  const fingerprint='review-'+hash_(JSON.stringify(item));
  if(cache.get(fingerprint))return {ok:true,requestId};
  const rate=Number(cache.get('guestbook-rate')||0);
  check_(rate<15);
  sheet.appendRow([requestId,new Date(),'Pending',sheetText_(item.name),item.experience,item.rating,sheetText_(item.review),sheetText_(item.feedback),'Yes']);
  cache.put(fingerprint,'1',600);
  cache.put('guestbook-rate',String(rate+1),600);
  return {ok:true,requestId};
}
function publicReviews_(){
  const sheet=reviewSheet_();
  if(sheet.getLastRow()<2)return [];
  return sheet.getRange(2,1,sheet.getLastRow()-1,9).getDisplayValues().reverse()
    .filter(row=>row[2]==='Approved' && row[8]==='Yes' && /^[1-5]$/.test(row[5]))
    .slice(0,30)
    .map(row=>({displayName:row[3],experience:row[4],rating:Number(row[5]),review:row[6]}));
}
// Owner runs this from the Apps Script editor once. Never call from doGet/doPost.
function setupReviews(){
  const props=PropertiesService.getScriptProperties(),lock=LockService.getScriptLock();
  check_(lock.tryLock(3000));
  try{
    const existing=props.getProperty('STUDIO_REVIEWS_SHEET_ID');
    if(existing){console.log('Existing review sheet: '+SpreadsheetApp.openById(existing).getUrl());return;}
    const book=SpreadsheetApp.create('LoveJoy Guestbook | Private Review Registry');
    const sheet=book.getSheets()[0];sheet.setName('Reviews');
    sheet.getRange(1,1,1,9).setValues([reviewColumns]).setBackground('#ff2d8d').setFontColor('#07182c').setFontWeight('bold');
    sheet.setFrozenRows(1);
    const validation=SpreadsheetApp.newDataValidation().requireValueInList(['Pending','Approved','Rejected'],true).setAllowInvalid(false).build();
    sheet.getRange('C2:C').setDataValidation(validation);
    sheet.setColumnWidth(7,380);sheet.setColumnWidth(8,380);
    props.setProperty('STUDIO_REVIEWS_SHEET_ID',book.getId());
    console.log('Private review sheet: '+book.getUrl());
  }finally{lock.releaseLock();}
}
