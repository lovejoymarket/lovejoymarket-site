// Run from repo root. Real bundled Apps Script handlers, synthetic provider boundaries only.
const assert=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto');
const bundle=require('node:child_process').execFileSync(process.execPath,['studio/build-deposits.cjs'],{encoding:'utf8'});
function fixture(){
  const ctx={now:Date.parse('2026-12-20T12:00Z'),events:[],busy:[],mail:[],orders:[],payments:[],requests:[]};
  const props=ctx.props={
    DEPOSIT_MODE:'sandbox',DEPOSIT_CLEANUP_MINUTES:'15',DEPOSIT_BOOK_ID:'private',
    STUDIO_CALENDAR_ID:'studio',DEPOSIT_RETURN:'https://preview.example/deposit-return.html',
    SQUARE_SANDBOX_LOCATION:'TEST',SQUARE_SANDBOX_VARIATIONS:'{"1":"ONE","3":"THREE","6":"SIX"}',
    SQUARE_SANDBOX_TOKEN:'fake',DEPOSIT_OWNER:'owner@example.invalid'
  };
  const cache=new Map(),data=[['Booking v1']];
  const sheet={getLastRow:()=>data.length,getRange:(i,j,n)=>({
    getValue:()=>i==='A1'?data[0][0]:data[i-1][j-1],
    setValue:v=>data[i-1][j-1]=v,
    setValues:([values])=>data[i-1]=values,
    getValues:()=>data.slice(i-1,i-1+n)
  })};
  let locked=false;
  const money=amount=>({currency:'USD',amount});
  function square(url,options){
    assert(url.startsWith('https://connect.squareupsandbox.com/v2/'));
    assert.equal(options.headers.Authorization,'Bearer fake');
    assert.equal(options.followRedirects,false);
    const path=url.split('/v2/')[1],id=path.split('/').pop();
    ctx.requests.push([options.method,path,options.payload]);
    if(path.startsWith('catalog/object/')){
      if(id==='ITEM')return {object:{id,type:'ITEM',item_data:{name:'Make It Official ♡'}}};
      return {object:{id,type:'ITEM_VARIATION',item_variation_data:{item_id:'ITEM',
        pricing_type:'FIXED_PRICING',price_money:money(ctx.override||{ONE:5000,THREE:12500,SIX:25000}[id])}}};
    }
    if(options.method==='post'){
      assert.equal(path,'online-checkout/payment-links');
      const {order,checkout_options,idempotency_key:key}=JSON.parse(options.payload);
      assert.equal(key,order.reference_id);
      assert(!JSON.stringify(options.payload).includes('private-answer'));
      assert.equal(checkout_options.allow_tipping,false);
      let saved=ctx.orders.find(o=>o.reference_id===key);
      if(!saved){
        const amount={ONE:5000,THREE:12500,SIX:25000}[order.line_items[0].catalog_object_id];
        saved={...order,state:'OPEN',id:'O'+ctx.orders.length,total_money:money(amount)};
        ctx.orders.push(saved);
        ctx.token=checkout_options.redirect_url.split('#')[1];
        ctx.onCreate?.();
        if(ctx.lostCreate)throw Error('timeout');
      }
      return {payment_link:{id:'L'+saved.id,order_id:saved.id,url:'https://sandbox.square.link/u/'+saved.id}};
    }
    if(options.method==='delete'){
      const o=ctx.orders.find(o=>o.id===id.slice(1));
      o.state='CANCELED';
      if(ctx.race)ctx.pay();
      return {cancelled_order_id:o.id};
    }
    if(path.startsWith('orders/')){
      if(ctx.down)throw Error('down');
      return {order:ctx.orders.find(o=>o.id===id)};
    }
    if(path.startsWith('payments?'))return {payments:ctx.payments};
    if(path.startsWith('payments/'))return {payment:ctx.payments.find(p=>p.id===id)};
    throw Error('Unexpected API');
  }
  const s={
    clock:ctx,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],getProperties:()=>props,setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})},
    SpreadsheetApp:{openById:id=>({getSheetByName:name=>id==='private' && name==='Deposits' && sheet}),flush(){}},
    CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
    LockService:{getScriptLock:()=>{
      let held=false;
      return {tryLock:()=>!locked && (held=locked=true),hasLock:()=>held,releaseLock:()=>held=locked=false};
    }},
    UrlFetchApp:{fetch:(url,opt)=>{
      const text=JSON.stringify(square(url,opt));
      return {getResponseCode:()=>200,getContentText:()=>text};
    }},
    Utilities:{getUuid:crypto.randomUUID,DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},
      computeDigest:(_,str)=>Array.from(crypto.createHash('sha256').update(str).digest()),
      formatDate:(d,z)=>new Intl.DateTimeFormat('sv-SE',{timeZone:z}).format(d),
      base64Decode:str=>new Int8Array(Buffer.from(str,'base64')),newBlob:(_,type,name)=>({type,name})},
    MailApp:{getRemainingDailyQuota:()=>50,sendEmail:m=>{ctx.mail.push(m);if(ctx.mailFailure)throw Error('timeout');}},
    ContentService:{MimeType:{JSON:1},createTextOutput:str=>({setMimeType:()=>JSON.parse(str)})},
    Calendar:{Freebusy:{query:({timeMin,timeMax})=>({calendars:{studio:{busy:ctx.busy.filter(b=>b.start<timeMax&&b.end>timeMin)}}})},
      Events:{insert:(event,id,opts)=>{
        assert.equal(id,'studio');assert.equal(opts.sendUpdates,'none');
        ctx.events.push(event);
        if(ctx.lostInsert)throw Error('timeout');
        return {...event,status:'confirmed'};
      },patch:(body,id,key)=>{
        const event=ctx.events.find(e=>e.id===key);
        Object.assign(event,body);
        return {...event,status:'confirmed'};
      },get:(id,key)=>({...ctx.events.find(e=>e.id===key),status:'confirmed'})}}
  };
  vm.runInNewContext(bundle+'\nDate.now=()=>clock.now;',s);
  ctx.move=(to,fullyPaid=false,revision=ctx.row().moves)=>{
    props.DEPOSIT_MOVE=JSON.stringify({ref:ctx.row().ref,to,fullyPaid,revision});
    s.moveDepositAppointment();
  };
  ctx.tick=s.reconcileDeposits;
  ctx.open=(booking='deposit')=>s.doGet({parameter:{booking}}).open;
  ctx.preflight=s.checkDepositSandbox;
  ctx.post=input=>{
    const contents=JSON.stringify(input);
    return s.doPost({postData:{contents},contentLength:contents.length});
  };
  ctx.status=()=>ctx.post({kind:'deposit-status',token:ctx.token});
  ctx.row=(i=1)=>JSON.parse(data[i][0]);
  ctx.pay=(at=ctx.now,extra={})=>{
    const o=ctx.orders[0];
    const p={id:'P',location_id:'TEST',order_id:o.id,status:'COMPLETED',
      amount_money:o.total_money,total_money:o.total_money,updated_at:new Date(at).toISOString(),...extra};
    ctx.payments.push(p);
    o.tenders=[{id:p.id,amount_money:o.total_money}];o.state='COMPLETED';
  };
  ctx.tick();
  return ctx;
}
function request(session='1hour',start='2027-03-14T16:00Z'){
  // Minimal synthetic JPEG marker fixture for the existing server validator.
  const data=Buffer.from([255,216,255,192,0,11,8,0,1,0,1,1,1,1,1,255,218,0,2,...Array(99).fill(0),255,217]).toString('base64');
  return {requestId:crypto.randomUUID(),kind:'deposit',started:1,fields:{name:'Sample',email:'client@example.invalid',
    session,placement:'arm',size:'small',guest:'none',availability:'ET',idea:'private-answer',
    booking_acknowledged:'yes',guests_acknowledged:'yes',policies_acknowledged:'yes',
    requested:String(Date.parse(start)),deposit_terms:'deposit-v1'},
    images:[{role:'reference',data},{role:'placement',data}]};
}
module.exports={fixture,request};
if(require.main===module){
  for(const [session,h,cents] of [['1hour',1,5000],['3hour',3,12500],['fullday',6,25000]]){
    const c=fixture(),q=request(session),start=+q.fields.requested;
    assert(c.open()[h].includes(start));
    let concurrent;
    c.onCreate=()=>{concurrent=c.post(request());};
    const result=c.post(q);
    assert(result.ok);assert(!concurrent.ok);
    assert.deepEqual(c.post(q),result);
    assert(!c.post({...q,fields:{...q.fields,idea:'changed'}}).ok);
    assert.equal(c.orders.length,1);
    assert.equal(c.row().amount,cents);
    assert.equal(c.row().expires-c.now,900000);
    assert.equal(c.mail[0].attachments.length,2);
    assert(!c.open()[1].includes(start));
    assert(!c.post(request('1hour','2027-03-14T17:30Z')).ok);
    assert.deepEqual(c.status(),{ok:true,state:'pending'});
    assert(!c.post({kind:'deposit-status',token:crypto.randomUUID(),state:'confirmed'}).ok);
    c.pay(c.now+899000);c.now+=960000;c.tick();c.tick();
    assert.deepEqual(c.status(),{ok:true,state:'confirmed'});
    assert.equal(c.events.length,1);
    const e=c.events[0];
    assert.equal(e.summary,'Booked');
    assert.deepEqual(Object.keys(e).sort(),['end','id','start','summary']);
    assert.equal(Date.parse(e.end.dateTime)-start,(h*60+35)*60000);
    assert.equal(c.mail.length,2);
    assert(!JSON.stringify([result,c.status(),c.open(),c.requests,c.events]).match(/private-answer|client@|Bearer|fake/));
    assert(!c.post(q).ok);
    c.now+=86400000;assert(!c.status().ok);
  }
  const c=fixture();
  c.preflight();assert.equal(c.orders.length+c.mail.length,0);
  assert(c.open('manual')[6].includes(Date.parse('2026-12-26T17:00Z')));
  assert(!c.open()[6].includes(Date.parse('2026-12-26T17:00Z')));
  assert(c.open()[6].includes(Date.parse('2027-03-13T17:00Z')));
  assert(c.open()[6].includes(Date.parse('2027-03-14T16:00Z')));
  assert(!c.post(request('fullday','2027-03-15T16:00Z')).ok);
  assert(!c.post(request('fullday','2026-12-26T17:00Z')).ok);
  for(const key of ['deposit_terms','policies_acknowledged','booking_acknowledged','guests_acknowledged']){
    const q=request();delete q.fields[key];assert(!c.post(q).ok);
  }
  assert(!c.post({...request(),images:[]}).ok);
  c.override=1;assert(!c.post(request()).ok);assert.equal(c.orders.length,0);
  c.override=null;c.now+=180001;assert(!c.post(request()).ok);
  c.tick();assert(c.post(request()).ok);
  c.now+=900001;c.tick();assert.equal(c.row().state,'CLOSING');
  assert(!c.open()[1].includes(c.row().start));
  c.now+=60000;c.tick();assert.equal(c.row().state,'RELEASED');
  assert(c.open()[1].includes(c.row().start));assert.equal(c.events.length,0);
  for(const scenario of ['late','race','double','refund','price','location','calendar','provider','pending','wrongOrder']){
    const d=fixture();
    assert(d.post(request()).ok);
    d.now+=901000;
    if(scenario==='race')d.race=true;
    else if(scenario==='provider')d.down=true;
    else{
      d.pay(scenario==='late'?d.now:d.now-3000);
      if(scenario==='double')d.orders[0].tenders.push(d.orders[0].tenders[0]);
      if(scenario==='refund')d.payments[0].refunded_money={amount:1};
      if(scenario==='price')d.payments[0].amount_money={amount:1,currency:'USD'};
      if(scenario==='location')d.payments[0].location_id='WRONG';
      if(scenario==='wrongOrder')d.payments[0].order_id='WRONG';
      if(scenario==='pending')d.payments[0].status='APPROVED';
      if(scenario==='calendar')d.busy.push({start:'2027-03-14T17:30:00Z',end:'2027-03-14T18:00:00Z'});
    }
    d.tick();d.tick();d.tick();d.tick();
    assert.equal(d.row().state,'REVIEW',scenario);
    assert.equal(d.events.length,0);assert.equal(d.mail.length,2);
    assert(!d.open()[1].includes(d.row().start));
  }
  const lag=fixture();lag.post(request());lag.now+=910000;lag.tick();
  lag.payments.push({order_id:lag.row().order,status:'COMPLETED'});
  lag.now+=60000;lag.tick();assert.equal(lag.row().state,'REVIEW');
  const blocked=fixture();
  blocked.busy.push({start:'2027-03-14T00:00:00Z',end:'2027-03-15T00:00:00Z'});
  assert(!blocked.post(request()).ok);
  const paused=fixture();delete paused.props.DEPOSIT_MODE;assert(!paused.post(request()).ok);
  for(const prepaid of [true,false]){
    const d=fixture();d.post(request());d.pay();d.tick();
    d.move('2027-03-20T16:00:00Z',prepaid);
    assert.throws(()=>d.move('2027-03-21T16:00:00Z',false,0));
    if(!prepaid)d.move('2027-03-21T16:00:00Z');
    assert.throws(()=>d.move('2027-03-27T16:00:00Z'));
    assert.equal(d.events.length,1);assert.equal(d.orders.length,1);
    assert.equal(d.row().moves,prepaid?1:2);
  }
  const notice=fixture();notice.post(request());notice.pay();notice.tick();
  notice.now=notice.row().start-86400000+1;
  assert.throws(()=>notice.move('2027-03-21T16:00:00Z'));
  notice.now--;notice.move('2027-03-21T16:00:00Z');
  const lost=fixture();lost.lostInsert=true;lost.post(request());lost.pay();lost.tick();lost.tick();
  assert.equal(lost.events.length,1);assert.equal(lost.row().state,'CONFIRMED');
  const retry=fixture();retry.lostCreate=true;assert(!retry.post(request()).ok);retry.tick();
  assert.equal(retry.orders.length,1);assert.equal(retry.row().state,'CLOSING');
  const mail=fixture();mail.post(request());mail.mailFailure=true;mail.pay();mail.tick();mail.tick();
  assert.equal(mail.mail.length,2);assert.equal(mail.row().delivery,'UNCERTAIN');
  console.log('Synthetic deposits passed: all prices, policies, photos, overlap, DST, expiry, provider races, privacy and retries.');
}
