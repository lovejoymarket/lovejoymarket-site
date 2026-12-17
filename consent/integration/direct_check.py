from direct import direct,here,Path,tempfile
from build import today,FIELDS
from playwright.sync_api import sync_playwright
import subprocess,json,pymupdf
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    dest=Path(tmp)/'project'
    direct(dest)
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (768,390,820):
        server=subprocess.Popen(['node',str(here/'direct-check.cjs'),str(dest),str(today),'blank' if width==820 else 'midnight' if width==768 else 'practice'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
        def bridge(*args):
            server.stdin.write(json.dumps(args)+'\n')
            server.stdin.flush()
            return json.loads(server.stdout.readline())
        p=b.new_page(viewport={'width':width,'height':900},has_touch=True)
        p.set_default_timeout(3000)
        p.expose_function('bridge',bridge)
        errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_content("""<script>window.google={script:{run:{withFailureHandler:bad=>({withSuccessHandler:ok=>({
        beginForm:()=>bridge('beginForm').then(ok,bad),
        submitForm:(...a)=>bridge('submitForm',...a).then(ok,bad)})})}}}</script>"""+(dest/'Form.html').read_text())
        def gate():
            assert p.is_disabled('#accept')
            p.eval_on_selector('#reading','e=>e.scrollTop=e.scrollHeight')
            p.click('#accept')
        def step(n):
            assert p.evaluate('position')==n,(n,p.inner_text('body')[-350:])
            assert p.evaluate('document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth')
        p.click('#next');gate()
        p.wait_for_function('position===1')
        if width==820:
            assert not p.evaluate('inputs.first.value')
            p.click('#next')
            step(1)
            p.evaluate("""()=>{
              for(const [key,v] of Object.entries({...example,appointment_date:session.today,client_date:session.today})){
                const input=inputs[key];
                if(input.type==='radio')form.elements[key].value=v;
                else if(input.type!=='checkbox')input.value=v;
              }
              changed();
            }""")
        step(1);p.click('#next');step(2)
        with p.expect_file_chooser() as f:p.get_by_role('button',name='Take a photo').click()
        f.value.set_files(here.parent/'prototype'/'synthetic-id.jpg')
        p.wait_for_function('!!files.client_id')
        p.click('#next');gate();gate();step(3)
        for ch in p.locator('input[type=checkbox]:visible').all():ch.check()
        p.click('#next');step(4)
        for ch in p.locator('input[type=checkbox]:visible').all():ch.check()
        pad=p.locator('canvas[tabindex]:visible')
        pad.tap(position={'x':15,'y':14})
        assert not p.evaluate('!!pads.client_signature')
        pad.scroll_into_view_if_needed()
        box=pad.bounding_box()
        cdp=p.context.new_cdp_session(p)
        for kind,x,y in [('touchStart',10,15),('touchMove',40,45),('touchMove',112,20),('touchEnd',0,0)]:
            cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=box['x']+x,y=box['y']+y)] if x else []))
        pad.tap(position={'x':80,'y':10})
        assert p.evaluate('pads.client_signature.length===1')
        p.click('#review');step(5)
        p.click('#send');gate()
        p.click('#send');p.wait_for_selector('#error:not(:empty)')
        assert ('PDF_WRITE' in p.inner_text('#error')) == (width!=820)
        p.click('#send');p.wait_for_function('position===6')
        assert 'Jessie has received your form' in p.inner_text('body')
        with pymupdf.open(dest/'Artist.pdf') as doc:
            assert len(doc)==2 and not doc.is_repaired
            images=[img for page in doc for img in page.get_images()]
            assert len(images)==1
            if width!=820:
                from PIL import Image
                expected=Image.open(here.parent/'prototype'/'synthetic-id.jpg').convert('RGB')
                assert pymupdf.Pixmap(doc,images[0][0]).samples==expected.tobytes()
            assert not doc[1].get_text(clip=FIELDS['artist_date']['rect']).strip()
            for key in ('client_signature','artist_signature'):
                rect=pymupdf.Rect(*FIELDS[key]['rect'])
                assert any(d['type']=='s' and rect.contains(d['rect']) and d['rect'].height>2 for d in doc[1].get_drawings())==(key=='client_signature')
        server.stdin.close()
        assert server.wait()==0
        assert not errors,errors
        print(width,'passed')
        p.close()
    b.close()
