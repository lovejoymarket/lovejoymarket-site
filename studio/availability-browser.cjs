const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const crypto=require('node:crypto');
const time=Date.parse('2026-12-30T01:02:00Z');
const sandbox={};vm.runInNewContext(fs.readFileSync('studio-rules.js','utf8')+';this.rules=studio;',sandbox);
const rule=sandbox.rules;const january16=['2027-01-16T00:00:00-05:00','2027-01-17T00:00:00-05:00'].map(Date.parse);const jan23Noon=Date.parse('2027-01-23T12:00:00-05:00');
const createOpen=(extra=[])=>Object.fromEntries([1,3,6].map(h=>[h,Array.from({length:162},(_,i)=>new Date(Date.parse(rule.first)+i*86400000).toISOString().slice(0,10)).flatMap(d=>rule.starts(d,h,[january16,...extra],time))]));
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
let blockedLater=false, offline=false, posts=[];
await context.route('**/*',async route=>{
 const req=route.request(),url=req.url();
 if(url.includes('script.google.com/macros/s/')){
  if(req.method()==='POST'){posts.push(JSON.parse(req.postData()));return route.fulfill({json:{ok:true,requestId:posts.at(-1).requestId},headers:{'access-control-allow-origin':'*'}});}
  return route.fulfill({json:offline?{ok:false}:{ok:true,open:createOpen(blockedLater?[[jan23Noon,jan23Noon+3600000]]:[])},headers:{'access-control-allow-origin':'*'}});
 }
 if(url.includes('gift-pool.js')) {const token='a'.repeat(48);return route.fulfill({contentType:'application/javascript',body:'const giftPool={"'+crypto.createHash('sha256').update(token).digest('hex')+'":1};'});}
 if(url.startsWith('http://127.0.0.1:8765/')){
  const path=decodeURIComponent(new URL(url).pathname.slice(1));
  if(path.includes('..')||!fs.existsSync(path)||!fs.statSync(path).isFile())return route.fulfill({status:404,body:'Not found'});
  return route.fulfill({path});
 }
 return route.abort();
});
const pg=await context.newPage();const errors=[];pg.on('pageerror',e=>errors.push(e.message));
async function go(path){await pg.goto('http://127.0.0.1:8765/'+path);await pg.locator('.lj-calendar .lj-grid button').first().waitFor({timeout:15000});}
async function jan(){if((await pg.locator('.lj-nav strong').first().textContent()).includes('December')) await pg.locator('.lj-nav button').nth(1).click();}
await go('tattoo-inquiry.html');await jan();
assert.equal(await pg.locator('[data-day="2027-01-16"]').getAttribute('data-full'),'');
assert.equal(await pg.locator('[name=availability]').evaluate(e=>e.readOnly),true);
assert.equal(await pg.locator('[name=availability]').evaluate(e=>e.form.studioValidate()),false);
await pg.locator('[data-day="2027-01-16"]').click();assert.equal(await pg.locator('.lj-full-day').isVisible(),true);assert.equal(await pg.locator('.lj-full-day button[data-start]').count(),0);
await pg.locator('.lj-full-day button[aria-label="Close"]').click();
assert(await pg.locator('[data-studio-date] option[value="2027-01-16"]').evaluate(e=>e.disabled));await pg.locator('[data-studio-date]').selectOption('2027-01-23');const req=pg.locator('[name=requested]');await req.selectOption(String(jan23Noon));
assert(await pg.locator('[name=availability]').evaluate(e=>e.form.studioValidate()));
 assert.equal(await pg.locator('[name=referral_detail]').isDisabled(),true);
assert.equal(await pg.locator('[data-referral-details]').isVisible(),false);
await pg.locator('[name=referral_source]').selectOption('Friend / client referral');
assert.equal(await pg.locator('[data-referral-label]').textContent(),'Who referred you? (optional)');
assert.equal(await pg.locator('[data-referral-details]').isVisible(),true);
await pg.locator('[name=referral_detail]').fill('Synthetic referral name');
await pg.locator('[name=referral_source]').selectOption('Instagram');
assert.equal(await pg.locator('[name=referral_detail]').inputValue(),'');
assert.equal(await pg.locator('[data-referral-label]').textContent(),'Which post or account? (optional)');
await pg.locator('[name=referral_source]').selectOption('Friend / client referral');
await pg.locator('[name=referral_detail]').fill('Synthetic referral name');
const payload=await pg.locator('form[data-booking-inquiry]').evaluate(f=>{const o=Object.fromEntries(new FormData(f));f.studioFields(o);return o;});assert.equal(payload.provisional_requested,String(jan23Noon));assert.equal(payload.session,'unsure');assert(!payload.requested);
assert(!await pg.locator('[name=alternate] option').evaluateAll(opts=>opts.some(o=>o.textContent.includes('16 Jan'))));
// Exercise the real direct-send listener with a synthetic POST intercepted above.
await pg.locator('button.lj-review').first().click();
await pg.waitForFunction(()=>document.querySelector('.lj-policy [role=region]')?.textContent!=='Loading…',{},{timeout:5000});console.log('Policy content',await pg.locator('.lj-policy [role=region]').textContent().then(t=>t.slice(0,80)));
await pg.locator('.lj-policy [role=region]').evaluate(e=>{e.scrollTop=e.scrollHeight;e.dispatchEvent(new Event('scroll'));});
await pg.locator('.lj-policy > button').click({timeout:5000});

await pg.locator('form[data-booking-inquiry]').evaluate(f=>{
 const values={referral_source:'Friend / client referral',name:'Synthetic Test',email:'test@example.test',phone:'5550100000',placement:'Test arm',size:'2 inches',color:'Black & gray',guest:'none',idea:'Synthetic fixture only'};
 for(const [k,v] of Object.entries(values)){const e=f.elements.namedItem(k);if(!e)continue;if(e.tagName==='SELECT'){const option=[...e.options].find(o=>o.value===v)||[...e.options].find(o=>o.value);e.value=option.value;}else e.value=v;}
 for(const e of f.querySelectorAll('input[type=checkbox][required]')){e.disabled=false;e.checked=true;}
});
assert((await pg.locator('form[data-booking-inquiry]').evaluate(f=>f.bookingPayload()?.body)).includes('Referral details: Synthetic referral name'));console.log('precheck',await pg.locator('form[data-booking-inquiry]').evaluate(f=>f.studioRecheck()));console.log('Before send',await pg.locator('form[data-booking-inquiry]').evaluate(f=>({valid:f.checkValidity(),invalid:[...f.querySelectorAll(':invalid')].map(e=>[e.name,e.value,e.validationMessage]),payload:!!f.bookingPayload()})));
await pg.evaluate(()=>{window.trace=[];const f=document.querySelector('form[data-booking-inquiry]');for(const key of ['studioRecheck','studioValidate','bookingPayload','studioFields']){const orig=f[key];f[key]=function(...args){const res=orig(...args);if(res instanceof Promise)return res.then(v=>{window.trace.push([key,!!v]);return v;});window.trace.push([key,!!res]);return res;};}});
console.log('button',await pg.locator('button.lj-send').evaluate(b=>({type:b.type,owner:b.form?.id,disabled:b.disabled,valid:b.form?.checkValidity()}))); await pg.locator('button.lj-send').evaluate(b=>b.form.requestSubmit(b));
await pg.waitForFunction(()=>document.querySelector('.lj-sent')?.open,{},{timeout:5000}).catch(async e=>{console.log('trace',await pg.evaluate(()=>window.trace));console.log('send status',await pg.locator('form').evaluate(f=>({booking:f.querySelector('[data-booking-status]')?.textContent,status:[...f.querySelectorAll('[role=status]')].map(e=>e.textContent),primary:f.elements.requested.value,avail:f.elements.availability.value,date:document.querySelector('[data-studio-date]').value,session:f.elements.session.value,backup:f.elements.alternate.value,valid:f.studioValidate(),payload:!!f.bookingPayload()})),posts);throw e;});
assert.equal(posts.length,1);assert.equal(posts[0].fields.session,'unsure');assert.equal(posts[0].fields.referral_source,'Friend / client referral');assert.equal(posts[0].fields.referral_detail,'Synthetic referral name');assert.equal(posts[0].fields.provisional_requested,String(jan23Noon));assert(!posts[0].fields.requested);
await pg.locator('.lj-sent button[aria-label="Close confirmation"]').click();
console.log('Actual regular inquiry direct-send fixture passed, no live email.');

blockedLater=true;assert.equal(await pg.locator('form[data-booking-inquiry]').evaluate(f=>f.studioRecheck()),false);
blockedLater=false;await pg.locator('button[data-refresh]').click();await pg.waitForFunction(()=>!document.querySelector('button[data-refresh]').disabled);
await pg.locator('[name=session]').selectOption('1hour');await jan();
assert.equal(await pg.locator('[data-day="2027-01-04"]').isDisabled(),false);
await pg.locator('[data-studio-date]').selectOption('2027-01-05');const a=await req.locator('option').allTextContents();assert(a.some(t=>t.includes('8:00'))&&!a.some(t=>t.includes('4:00'))&&!a.some(t=>t.includes('5:00'))&&!a.some(t=>t.includes('6:00')));
await pg.locator('[name=session]').selectOption('3hour');assert.equal(await pg.locator('[data-day="2027-01-05"]').isDisabled(),true);
offline=true;await pg.locator('button[data-refresh]').click();await pg.waitForFunction(()=>!document.querySelector('button[data-refresh]').disabled);assert.equal(await pg.locator('form[data-booking-inquiry]').evaluate(f=>f.studioValidate()),false);offline=false;
console.log('Regular: blocked date/read-only field, unsure, backup, recovery hours, stale slot and offline guards passed.');
await go('tattoos.html');await jan();assert.equal(await pg.locator('[data-day="2027-01-16"]').getAttribute('data-full'),'');await pg.locator('[data-day="2027-01-16"]').click();assert.equal(await pg.locator('.lj-full-day button[data-start]').count(),0);console.log('Tattoo landing page passed');
await pg.goto('http://127.0.0.1:8765/holiday-certificates.html');assert.equal(await pg.locator('[data-holiday-form],.lj-calendar').count(),0);assert(await pg.locator('#inquiry a[href="mailto:hello@lovejoymarket.co"]').count());assert(await pg.locator('meta[name=robots]').getAttribute('content').then(t=>t.includes('noindex')));console.log('Existing certificate support is unlisted with no public booking passed');
await pg.goto('http://127.0.0.1:8765/certificate-reveal.html#'+'a'.repeat(48));await pg.locator('#gift > button').click();await pg.locator('#gift article a.session-button[href]').waitFor({timeout:10000});assert((await pg.locator('#gift article a.session-button').getAttribute('href')).endsWith('#'+'a'.repeat(48)));console.log('Synthetic certificate reveal passed');
await go('certificate-booking.html#'+ 'a'.repeat(48));await jan();assert(await pg.locator('[data-studio-date] option[value="2027-01-16"]').evaluate(e=>e.disabled));await pg.locator('[name=referral_source]').selectOption('Google or other internet search');assert.equal(await pg.locator('[data-referral-label]').textContent(),'What did you search for? (optional)');console.log('Certificate redemption and referral passed');
await go('events-private.html');await jan();assert(await pg.locator('[data-day="2027-01-16"]').isDisabled());assert.equal(await pg.locator('[name=date] option[value="2027-01-16"]').count(),0);console.log('Private event passed');
await go('tattoo-party-inquiry.html');assert.equal(await pg.locator('[name=preferred_date] option[value="2027-01-16"]').count(),0);assert(await pg.locator('[name=preferred_date] option').count()>1);await pg.locator('[name=referral_source]').selectOption('Friend / client referral');assert.equal(await pg.locator('[data-referral-label]').textContent(),'Who referred you? (optional)');console.log('Party dates and referral passed');
assert.equal(posts.length,2);assert.equal(posts[1].kind,'gift-delivery');assert.equal(posts[1].fields.action,'status');console.log('One intercepted inquiry and one synthetic delivery-status check; no real submissions. Browser errors:',errors);
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
