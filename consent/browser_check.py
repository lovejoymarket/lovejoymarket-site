"""Local synthetic browser smoke test. Never connect to an external service."""
from test_intake import s,sample,day,fake,os,base64
import uvicorn,threading,time
from playwright.sync_api import sync_playwright
server=uvicorn.Server(uvicorn.Config(s.app,host='127.0.0.1',port=8100,access_log=False))
threading.Thread(target=server.run,daemon=True).start()
for _ in range(80):
    if server.started:break
    time.sleep(.05)
assert server.started
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,minor in [(1280,False),(375,True),(768,False)]:
        page=b.new_page(viewport=dict(width=w,height=820),has_touch=w!=1280)
        page.set_default_timeout(5000)
        page.on('pageerror',lambda e: print(str(e)[:130]))
        page.goto(os.environ['CONSENT_ORIGIN'])
        page.fill('#token',s.issue(str(day)))
        page.click('#begin')
        page.wait_for_selector('#review')
        assert page.is_disabled('#review') and not page.is_visible('input[type=file]')
        page.evaluate('''()=>{
          const original=session;
          session={today:'2026-02-28',day:'2026-03-02',minorAllowed:true};
          inputs.dob.value='2008-03-01';changed();
          if(!document.querySelector('#review').disabled||inputs.client_id.offsetWidth)throw Error('birthday gate');
          session.minorAllowed=false;inputs.dob.value='2010-01-01';changed();
          if(!document.querySelector('#review').disabled||inputs.client_id.offsetWidth)throw Error('minor gate');
          session=original;
        }''')
        data=sample(minor)
        page.evaluate("""d=>{
         inputs.dob.value=d.dob;form.elements.med_0.value="yes";changed();
         for (const [k,i] of Object.entries(inputs)){
           if(nodes[k].hidden||['file'].includes(i.type)||i.tagName==='CANVAS')continue;
           if(i.type==='radio')form.elements[k].value=d[k];
           else if(i.type==='checkbox')i.checked=true;
           else i.value=d[k];
         }
         changed();
        }""",data)
        if os.getenv('SAMPLE_OUT'):
            page.locator('details').first.scroll_into_view_if_needed()
            page.evaluate("document.querySelector('details').scrollIntoView()")
            page.screenshot(path=os.path.join(os.environ['SAMPLE_OUT'],f'intake-{w}.png'))
        for file in page.locator('input[type=file]:visible').all():
            file.set_input_files({'name':'test.png','mimeType':'image/png','buffer':base64.b64decode(fake().split(',')[1])})
        for j,c in enumerate(page.locator('canvas:visible').all()):
            c.scroll_into_view_if_needed()
            rect=c.bounding_box()
            x,y=rect['x']+10,rect['y']+10
            if w==1280:
                page.mouse.move(x,y);page.mouse.down()
                page.mouse.move(x+100,y+30,steps=10);page.mouse.up()
            else:
                client=page.context.new_cdp_session(page)
                if w==375:
                    for kind,points in [('touchStart',[dict(x=x,y=y)]),('touchMove',[dict(x=x+90,y=y+30+j*10)]),('touchEnd',[])]:
                        client.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
                else:
                    for kind in ['mousePressed','mouseMoved','mouseReleased']:
                        client.send('Input.dispatchMouseEvent',dict(type=kind,pointerType='pen',button='left',x=x if kind=='mousePressed' else x+110,y=y if kind=='mousePressed' else y+35))
        page.click('#review')
        print(w,page.locator('#error').text_content(),page.evaluate('document.body.scrollWidth'))
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        if not page.is_visible("#summary"):print(page.evaluate("Object.keys(inputs).filter(k=>inputs[k].getAttribute('aria-invalid')==='true')"));raise AssertionError
        if w==768:
            page.fill('input[autocomplete=given-name]','Corrected')
            assert page.evaluate("!Object.keys(pads).length&&!inputs.intent.checked") and not page.is_visible('#summary')
            page.fill('input[autocomplete=given-name]',data['first'])
            page.evaluate("inputs.intent.click()")
            c.scroll_into_view_if_needed()
            rect=c.bounding_box()
            page.mouse.move(rect['x']+10,rect['y']+10)
            page.mouse.down()
            page.mouse.move(rect['x']+170,rect['y']+55,steps=10)
            page.mouse.up()
            page.click('#review')
            print('edit clears signature and permits re-signing',w)
        page.click('button[type=submit]')
        page.wait_for_selector('#done')
        with page.expect_download() as wait:
            page.click('#download')
        assert wait.value.path().read_bytes().startswith(b'%PDF-')
        print('submitted and downloaded',w)
        page.close()
    b.close()
server.should_exit=True
