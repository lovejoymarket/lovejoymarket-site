// No catalog writes. Live identifiers are a denylist for the isolated build.
const depositCatalog_={
  location:'L0S2ED7ZDC6HS',
  variations:{1:'K35KQADNTVAZ77CONJELGVAR',3:'X36ZMPAIUUIL4GKRSGCKMRZJ',6:'ILACOUT6KBC73TO2TG6BGOQ5'},
  cents:{1:5000,3:12500,6:25000}
};
function squareSettings_(){
  const p=PropertiesService.getScriptProperties().getProperties();
  if(!depositSandbox_){
    check_(p.SQUARE_LIVE_TOKEN);
    return {location:depositCatalog_.location,variations:depositCatalog_.variations,
      returnUrl:'https://lovejoymarket.co/deposit-return.html',owner:'hello@lovejoymarket.co'};
  }
  check_(p.SQUARE_SANDBOX_TOKEN && p.DEPOSIT_OWNER &&
    /^[^\s,;<>@]+@[^\s,;<>@]+$/.test(p.DEPOSIT_OWNER));
  const location=p.SQUARE_SANDBOX_LOCATION;
  const variations=JSON.parse(p.SQUARE_SANDBOX_VARIATIONS);
  const ids=[1,3,6].map(h=>variations[h]);
  check_(location!==depositCatalog_.location && new Set(ids).size===3 &&
    [location,...ids].every(id=>typeof id==='string' && /^[A-Z0-9_-]+$/.test(id) &&
      !Object.values(depositCatalog_.variations).includes(id)));
  check_(/^https:\/\/[a-z0-9.-]+\/([a-z0-9_-]+\/)*deposit-return\.html$/.test(p.DEPOSIT_RETURN));
  return {location,variations,returnUrl:p.DEPOSIT_RETURN,owner:p.DEPOSIT_OWNER};
}
function square_(method,path,body){
  const host=depositSandbox_?'connect.squareupsandbox.com':'connect.squareup.com';
  const token=PropertiesService.getScriptProperties().getProperty(depositSandbox_?'SQUARE_SANDBOX_TOKEN':'SQUARE_LIVE_TOKEN');
  check_(token);
  const options={method,followRedirects:false,muteHttpExceptions:true,
    headers:{Authorization:'Bearer '+token,'Square-Version':'2025-10-16'}};
  if(body){options.contentType='application/json';options.payload=JSON.stringify(body);}
  const response=UrlFetchApp.fetch('https://'+host+'/v2/'+path,options);
  if(response.getResponseCode()<200 || response.getResponseCode()>=300)throw Error('provider');
  return JSON.parse(response.getContentText());
}
function exactDeposit_(money,r){
  return money?.currency==='USD' && money.amount===r.amount;
}
function checkVariation_(r){
  const item=id=>square_('get','catalog/object/'+encodeURIComponent(id)).object;
  const v=item(r.variation),data=v.item_variation_data;
  check_(v.id===r.variation && v.type==='ITEM_VARIATION' && !v.is_deleted &&
    data.pricing_type==='FIXED_PRICING' && exactDeposit_(data.price_money,r));
  const parent=item(data.item_id);
  check_(parent.id===data.item_id && parent.type==='ITEM' && !parent.is_deleted &&
    parent.item_data.name==='Make It Official ♡');
  for(const object of [v,parent]){
    check_(!object.absent_at_location_ids?.includes(r.location) &&
      (object.present_at_all_locations!==false || object.present_at_location_ids?.includes(r.location)));
  }
  for(const override of data.location_overrides||[]){
    if(override.location_id===r.location)check_(!override.sold_out &&
      (!override.price_money || exactDeposit_(override.price_money,r)));
  }
}
function createCheckout_(r){
  // An order-based one-time link. Never use a reusable quick-pay link.
  const link=square_('post','online-checkout/payment-links',{
    idempotency_key:r.ref,
    order:{location_id:r.location,reference_id:r.ref,
      line_items:[{catalog_object_id:r.variation,quantity:'1'}]},
    checkout_options:{allow_tipping:false,redirect_url:r.redirect}
  }).payment_link;
  const allowed=depositSandbox_?/^https:\/\/(sandbox\.square\.link|sandbox\.squareup\.com)\//:/^https:\/\/(square\.link|squareup\.com)\//;
  check_(link?.id && link.order_id && allowed.test(link.url));
  r.link=link.id;r.order=link.order_id;r.url=link.url;
}
function orderFor_(r){
  const o=square_('get','orders/'+encodeURIComponent(r.order)).order;
  const line=o?.line_items?.[0];
  check_(o?.id===r.order && o.reference_id===r.ref && o.location_id===r.location &&
    o.line_items?.length===1 && line.catalog_object_id===r.variation && line.quantity==='1' &&
    exactDeposit_(o.total_money,r) && !o.refunds?.length && !o.returns?.length);
  return o;
}
function paidAt_(o,r){
  const t=o.tenders[0],id=t.payment_id||t.id;
  check_(id && o.tenders.length===1 && exactDeposit_(t.amount_money,r));
  const p=square_('get','payments/'+encodeURIComponent(id)).payment;
  check_(p?.id===id && p.order_id===r.order && p.location_id===r.location &&
    exactDeposit_(p.amount_money,r) && exactDeposit_(p.total_money,r) &&
    !p.refunded_money?.amount && !p.refund_ids?.length);
  if(p.status==='PENDING'||p.status==='APPROVED')return null;
  check_(p.status==='COMPLETED' && o.state==='COMPLETED');
  r.payment=p.id;
  // Conservative when a later Square update makes the completion time uncertain.
  const time=Date.parse(p.card_details?.card_payment_timeline?.captured_at || p.updated_at);
  check_(Number.isFinite(time) && time>=r.created);
  return time;
}
function closeCheckout_(r){
  const result=square_('delete','online-checkout/payment-links/'+encodeURIComponent(r.link));
  check_(result.cancelled_order_id===r.order);
}
// A canceled order alone isn't enough if Square's tender view is lagging.
// Read only the hold window, never persist or log unrelated payments.
function verifyNoPayment_(r){
  const query='payments?location_id='+encodeURIComponent(r.location)+
    '&begin_time='+encodeURIComponent(new Date(r.created-60000).toISOString());
  let cursor='';
  for(let page=0;page<5;page++){
    const result=square_('get',query+cursor);
    check_(Array.isArray(result.payments));
    for(const p of result.payments){
      if(p.order_id===r.order)check_(['FAILED','CANCELED'].includes(p.status));
    }
    if(!result.cursor)return;
    cursor='&cursor='+encodeURIComponent(result.cursor);
  }
  throw Error('invalid');
}

// Run manually in the isolated editor before enabling test intake.
// Only reads the catalog, private sheet and availability. No checkout or mail.
function checkDepositSandbox(){
  check_(depositSandbox_);
  const settings=squareSettings_();
  for(const h of [1,3,6]){
    checkVariation_({location:settings.location,variation:settings.variations[h],amount:depositCatalog_.cents[h]});
  }
  cleanupMinutes_();
  availability_(true);
  check_(MailApp.getRemainingDailyQuota()>2);
  console.log('Sandbox variations, private registry access, FreeBusy and mail quota checked.');
}
