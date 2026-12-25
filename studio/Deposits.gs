// One owner, one script lock, one restricted workbook. Nothing in this sheet is public.
const holdMs_=15*60000;
const depositTerms_='deposit-v1';
function depositSheet_(){
  const id=PropertiesService.getScriptProperties().getProperty('DEPOSIT_BOOK_ID');
  check_(id);
  const sheet=SpreadsheetApp.openById(id).getSheetByName('Deposits');
  check_(sheet && sheet.getRange('A1').getValue()==='Booking v1');
  return sheet;
}
function depositRows_(){
  const sheet=depositSheet_(),n=sheet.getLastRow()-1;
  if(!n)return [];
  return sheet.getRange(2,1,n,1).getValues().map(([value],i)=>{
    const r=JSON.parse(value);
    check_(r.row===i+2 && r.start<r.end && r.ref);
    return r;
  });
}
function saveDeposit_(r){
  const sheet=depositSheet_();
  const cell=sheet.getRange(r.row,1);
  check_(JSON.parse(cell.getValue()).ref===r.ref);
  cell.setValue(JSON.stringify(r));
  SpreadsheetApp.flush();
}
function depositBlocks_(){
  // Time alone never frees a hold, including on trigger or provider failure.
  return depositRows_().filter(r=>r.state!=='RELEASED').flatMap(r=>
    r.target ? [[r.start,r.end],r.target] : [[r.start,r.end]]);
}
function cleanupMinutes_(){
  const value=PropertiesService.getScriptProperties().getProperty('DEPOSIT_CLEANUP_MINUTES');
  check_(/^\d{1,2}$/.test(value||''));
  return Number(value);
}
function depositEligible_(start,h,busy,now,cleanup){
  const end=start+(h*60+studio.consult+cleanup)*60000;
  return start>now+holdMs_ && (h!==6 || start>=now+14*86400000) &&
    !busy.some(([a,b])=>start<b && end>a);
}
function depositStatus_(token){
  check_(typeof token==='string' && /^[a-f0-9-]{36}$/.test(token));
  const digest=hash_(token);
  const r=depositRows_().find(row=>row.receipt===digest);
  check_(r && Date.now()<r.created+86400000);
  const state=({CONFIRMED:'confirmed',RELEASED:'expired',REVIEW:'review'})[r.state]||'pending';
  return {ok:true,state};
}
function checkoutResponse_(r,requestId){
  check_(r.state==='HELD' && Date.now()<r.expires);
  return {ok:true,requestId,checkout:r.url};
}
function depositPost_(input,lock){
  if(input.kind==='deposit-status')return depositStatus_(input.token);
  const {fields:f,images,started,requestId}=input;
  const props=PropertiesService.getScriptProperties();
  check_(props.getProperty('DEPOSIT_MODE')===(depositSandbox_?'sandbox':'approved-live') &&
    Date.now()-Number(props.getProperty('DEPOSIT_TICK'))<180000 &&
    typeof requestId==='string' && /^[a-f0-9-]{36}$/.test(requestId) &&
    Number.isFinite(started) && Date.now()-started>=1500 &&
    f.deposit_terms===depositTerms_ && /^\d{13}$/.test(f.requested) &&
    [1,3,6].includes(studio.hours[f.session]) && !f.alternate && !f.certificate);
  const attachments=photos_(images,true);
  check_(images.some(x=>x.role==='reference') && images.some(x=>x.role==='placement'));
  const key=hash_(requestId),digest=hash_(JSON.stringify([f,images]));
  check_(lock.tryLock(5000));
  const rows=depositRows_();
  const prior=rows.find(r=>r.key===key);
  if(prior){
    check_(prior.digest===digest);
    return checkoutResponse_(prior,requestId);
  }
  const recent=rows.filter(r=>r.created>Date.now()-600000);
  const email=hash_(f.email.toLowerCase());
  check_(recent.length<20 && recent.filter(r=>r.email===email).length<3 &&
    MailApp.getRemainingDailyQuota()>2);
  const settings=squareSettings_(),h=studio.hours[f.session],start=Number(f.requested);
  const cleanup=cleanupMinutes_();
  const r={key,digest,email,start,end:start+(h*60+studio.consult+cleanup)*60000,
    hours:h,amount:depositCatalog_.cents[h],variation:settings.variations[h],
    location:settings.location,ref:Utilities.getUuid(),terms:depositTerms_,moves:0};
  const busy=availability_(true);
  verify_('tattoo-inquiry',f,busy);
  if(!depositEligible_(start,h,busy,Date.now(),cleanup))throw Error('busy');
  checkVariation_(r);
  const token=Utilities.getUuid();
  r.receipt=hash_(token);
  r.redirect=settings.returnUrl+'#'+token;
  r.created=Date.now();r.expires=r.created+holdMs_;r.state='CREATING';
  const sheet=depositSheet_();
  r.row=sheet.getLastRow()+1;
  // JSON starts with a brace, even when a client types spreadsheet formulas.
  sheet.getRange(r.row,1,1,2).setValues([[JSON.stringify(r),JSON.stringify(f)]]);
  SpreadsheetApp.flush();
  try{
    createCheckout_(r);
    saveDeposit_(r);
    const order=orderFor_(r);
    check_(order.state==='OPEN' && !order.tenders?.length && Date.now()<r.expires);
    MailApp.sendEmail({to:settings.owner,subject:'LoveJoy | Pending deposit · '+r.ref,
      body:'Pending only. See the private booking sheet for details.',attachments});
    r.state='HELD';
    saveDeposit_(r);
    return checkoutResponse_(r,requestId);
  }catch(err){
    // Never issue another order after an ambiguous create. The trigger recovers
    // the same link with the durable idempotency key and closes the unused link.
    throw Error('unconfirmed');
  }
}
function flagDeposit_(r,reason){
  r.state='REVIEW';r.reason=reason;
  saveDeposit_(r);
}
function notifyDeposit_(r){
  if(r.notice===r.state || !['REVIEW','CONFIRMED'].includes(r.state))return;
  const owner=squareSettings_().owner;
  check_(MailApp.getRemainingDailyQuota()>0);
  // Reserve before send. If mail is uncertain, the owner checks the sheet and
  // Sent. Never retry an ambiguous confirmation automatically.
  r.notice=r.state;r.delivery='UNCERTAIN';saveDeposit_(r);
  MailApp.sendEmail({to:owner,subject:'LoveJoy | '+(r.state==='REVIEW'?'Jessie, review needed':'Booked')+' · '+r.ref,
    body:'Check the private booking sheet, row '+r.row+'. '+(r.reason||'Deposit verified.')});
  r.delivery='SENT';saveDeposit_(r);
}
function calendarId_(){
  const id=PropertiesService.getScriptProperties().getProperty('STUDIO_CALENDAR_ID');
  check_(id);return id;
}
function checkEvent_(event,r){
  check_(event.id===r.event && event.summary==='Booked' && event.status==='confirmed' &&
    !event.attendees?.length && !event.description && !event.location && event.transparency!=='transparent' &&
    Date.parse(event.start.dateTime)===r.start && Date.parse(event.end.dateTime)===r.end);
}
function confirmDeposit_(r){
  const id=calendarId_();
  if(r.state==='WRITING'){
    // A previous insert may have succeeded even if Apps Script timed out.
    checkEvent_(Calendar.Events.get(id,r.event),r);
  }else{
    if(r.start<=Date.now() || busy_(true).some(([a,b])=>r.start<b && r.end>a)){
      return flagDeposit_(r,'Calendar conflict');
    }
    r.event='b'+hash_(r.ref);
    r.state='WRITING';saveDeposit_(r);
    const event=Calendar.Events.insert({id:r.event,summary:'Booked',
      start:{dateTime:new Date(r.start).toISOString()},end:{dateTime:new Date(r.end).toISOString()}},
      id,{sendUpdates:'none'});
    checkEvent_(event,r);
  }
  r.state='CONFIRMED';saveDeposit_(r);
}
function reconcileOne_(r){
  if(r.state==='MOVING')return flagDeposit_(r,'Check interrupted appointment move');
  if(r.state==='WRITING')return confirmDeposit_(r);
  if(r.state==='CREATING' && !r.link){
    if(Date.now()-r.created>3600000)return flagDeposit_(r,'Check interrupted checkout creation');
    createCheckout_(r);
    saveDeposit_(r);
  }
  const order=orderFor_(r);
  if(order.tenders?.length){
    const when=paidAt_(order,r);
    if(when===null && Date.now()<r.expires)return;
    if(!when || when>r.expires || r.state!=='HELD'){
      return flagDeposit_(r,'Check late or incomplete payment');
    }
    return confirmDeposit_(r);
  }
  if(r.state==='CLOSING'){
    check_(order.state==='CANCELED');
    // Second independent read on a later tick, after Square disabled checkout.
    if(Date.now()>=r.closed+30000){
      verifyNoPayment_(r);
      r.state='RELEASED';saveDeposit_(r);
    }
    return;
  }
  check_(order.state==='OPEN');
  if(Date.now()<r.expires && r.state==='HELD')return;
  closeCheckout_(r);
  const after=orderFor_(r);
  check_(after.state==='CANCELED' && !after.tenders?.length);
  r.closed=Date.now();r.state='CLOSING';saveDeposit_(r);
}
// Install a one-minute time trigger from the editor. Keep it running when paused.
function reconcileDeposits(){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000))return;
  try{
    squareSettings_();
    const start=Date.now();
    const rows=depositRows_().filter(r=>r.state!=='RELEASED' && r.notice!==r.state)
      .sort((a,b)=>(a.checked||0)-(b.checked||0));
    for(const r of rows){
      if(Date.now()-start>40000)return;
      r.checked=Date.now();
      if(!['CONFIRMED','REVIEW'].includes(r.state)){
        try{
          reconcileOne_(r);
          r.errors=0;
        }catch(err){
          r.errors=(r.errors||0)+1;
          if(err.message==='invalid'||r.errors>=3)flagDeposit_(r,'Verify Square and Calendar before releasing');
        }
        saveDeposit_(r);
      }
      if(['CONFIRMED','REVIEW'].includes(r.state)){
        try{notifyDeposit_(r);}catch(err){ /* durable notice state controls retries */ }
      }
    }
    PropertiesService.getScriptProperties().setProperty('DEPOSIT_TICK',String(Date.now()));
  }finally{lock.releaseLock();}
}

// Owner editor only. Never dispatch moves from a web request. A move can only
// affect this integration's event, with an exact revision and time match.
function moveDepositAppointment(){
  const props=PropertiesService.getScriptProperties(),lock=LockService.getScriptLock();
  check_(lock.tryLock(5000));
  try{
    const change=JSON.parse(props.getProperty('DEPOSIT_MOVE'));
    const r=depositRows_().find(row=>row.ref===change.ref);
    check_(r?.state==='CONFIRMED' && r.moves===change.revision && r.event==='b'+hash_(r.ref));
    check_(typeof change.fullyPaid==='boolean');
    const prepaid=r.prepaid || change.fullyPaid;
    const now=Date.now(),start=Date.parse(change.to);
    check_(change.to.endsWith('Z') && r.moves<(prepaid?1:2) && r.start-now>=86400000);
    const id=calendarId_();
    checkEvent_(Calendar.Events.get(id,r.event),r);
    const busy=availability_(true);
    const day=Utilities.formatDate(new Date(start),'America/Indiana/Indianapolis','yyyy-MM-dd');
    const cleanup=cleanupMinutes_();
    check_(studio.starts(day,r.hours,busy,now).includes(start) &&
      depositEligible_(start,r.hours,busy,now,cleanup));
    const end=start+(60*r.hours+studio.consult+cleanup)*60000;
    r.target=[start,end];r.state='MOVING';saveDeposit_(r);
    const result=Calendar.Events.patch({start:{dateTime:new Date(start).toISOString()},
      end:{dateTime:new Date(end).toISOString()}},id,r.event,{sendUpdates:'none'});
    checkEvent_(result,{...r,start,end});
    r.history=r.history||[];
    r.history.push([r.start,r.end,now]);
    r.start=start;r.end=end;r.prepaid=prepaid;r.moves++;delete r.target;
    r.state='CONFIRMED';saveDeposit_(r);
    props.deleteProperty('DEPOSIT_MOVE');
  }finally{lock.releaseLock();}
}
