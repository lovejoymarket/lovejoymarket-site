// Playwright + Chromium. All requests intercepted. No site, Google or Square access.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {fixture}=require('./deposit-check.cjs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    for(const [session,price] of [['1hour',50],['3hour',125],['fullday',250],['off',0]]){
      const c=fixture(),errors=[];
      const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.clock.setFixedTime(new Date(c.now));
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.hostname==='sandbox.square.link')return route.fulfill({body:'Hosted checkout'});
        if(url.pathname==='/exec'||url.hostname==='script.google.com'){
          if(req.method()==='POST'){
            const input=req.postDataJSON();input.started-=2000; // fixed browser clock
            return route.fulfill({json:c.post(input)});
          }
          return route.fulfill({json:{ok:true,open:c.open(url.searchParams.get('booking'))}});
        }
        if(url.hostname!=='preview.example')return route.abort();
        const file=url.pathname.slice(1);
        if(file==='studio-config.js' && price){
          const body=fs.readFileSync(file,'utf8').replace("depositPreview = ''","depositPreview = 'https://preview.example/exec'");
          return route.fulfill({contentType:'application/javascript',body});
        }
        if(!fs.existsSync(file))return route.fulfill({status:404});
        return route.fulfill({path:file});
      });
      await page.goto('https://preview.example/tattoo-inquiry.html?session='+(price?session:'1hour')+'&day=2027-03-14#availability');
      const form=page.locator('#tattoo-inquiry-form');
      await form.locator('[name=requested] option').nth(1).waitFor({state:'attached'});
      await form.locator('[name=requested]').selectOption({index:1});
      const pay=form.getByRole('button',{name:/Hold my time/});
      if(!price){
        assert.equal(await pay.count(),0);assert(await form.locator('[data-booking-deposit]').isVisible());
        assert(await form.getByText('Send my inquiry ♡').isVisible());
        await page.close();continue;
      }
      assert.equal(await pay.textContent(),'Hold my time & pay $'+price+' ♡');
      assert(!await form.locator('[data-booking-deposit]').isVisible());
      assert(await form.locator('[name=policies_acknowledged]').isDisabled());
      await form.locator('.lj-review').click();
      const modal=page.locator('dialog.lj-policy');
      await modal.getByText(/reschedule a deposit booking twice/).waitFor();
      await modal.getByRole('region').evaluate(el=>el.scrollTop=el.scrollHeight);
      await modal.getByText(/I’ve read these policies/).click();
      for(const [name,v] of Object.entries({name:'Synthetic',email:'client@example.invalid',placement:'arm',size:'small',idea:'private-answer'})){
        await form.locator('[name='+name+']').fill(v);
      }
      await form.locator('[name=guest]').selectOption('none');
      for(const el of await form.locator('input[type=checkbox][name]').all())await el.check();
      await pay.click();
      await form.getByText(/check the rescheduling agreement/).waitFor();
      await form.locator('.lj-uploads input[type=checkbox]').check();
      await pay.click();
      await form.getByText(/Please add a reference/).waitFor();
      const photo={name:'sample.png',mimeType:'image/png',buffer:fs.readFileSync('lovejoy-wordmark.png')};
      for(const file of await form.locator('input[type=file]').all()){
        await file.setInputFiles(photo);await form.getByText('Photos ready ♡').waitFor();
      }
      assert.equal(await form.locator('.lj-uploads img').count(),2);
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('lovejoy.tattoo-inquiry.draft.v1')),null);
      if(process.env.PREVIEW_DIR && price===50){
        await pay.evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.waitForTimeout(500);
        await page.screenshot({path:process.env.PREVIEW_DIR+'/deposit.png'});
      }
      const rect=await pay.boundingBox();
      assert(rect.x>=0 && rect.x+rect.width<=390 && rect.height>=44);
      await pay.click();
      await page.waitForURL('https://sandbox.square.link/**');
      assert.equal(c.orders.length,1);
      const back='https://preview.example/deposit-return.html?paid=true#'+c.token;
      await page.goto(back);
      assert(!page.url().includes(c.token));
      assert(!/You’re booked/.test(await page.locator('h1').textContent()));
      c.pay();c.tick();
      await page.goto(back);
      await page.getByText('You’re booked ♡').waitFor();
      if(process.env.PREVIEW_DIR && price===50){
        await page.screenshot({path:process.env.PREVIEW_DIR+'/confirmed.png'});
      }
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('Chromium mobile passed: manual fallback, three deposits, policies, JPEG uploads, redirect and verified return.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
