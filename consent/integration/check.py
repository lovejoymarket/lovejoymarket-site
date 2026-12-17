"""Exercise the built Apps Script UI through a local RPC bridge with fake Google services."""
from bundle import editor_check,package,here,Path,tempfile
from build import today,FIELDS
from playwright.sync_api import sync_playwright
import subprocess,json,pymupdf
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    dest=Path(tmp)/'editor'
    package(dest)
    editor=Path(tmp)/'editor-only'
    editor_check(editor)
    subprocess.run(['node',str(here/'editor-check.cjs'),str(editor),str(today)],check=True)
    server=subprocess.Popen(['node',str(here/'simulate.cjs'),str(dest),str(today)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    def rpc(*args):
        server.stdin.write(json.dumps(args)+'\n')
        server.stdin.flush()
        return json.loads(server.stdout.readline())
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    def page(name,width,fragment=''):
        p=b.new_page(viewport={'width':width,'height':900},has_touch=True)
        p.set_default_timeout(4000)
        p.expose_function('rpc',rpc)
        p.on('pageerror',lambda e:print(str(e)[:120]))
        p.add_init_script("""window.google={script:{url:{getLocation:cb=>cb({hash:location.hash.slice(1)})},run:{withFailureHandler:bad=>({withSuccessHandler:ok=>({
        artistRequest:(...a)=>rpc('artistRequest',...a).then(ok,bad),
        clientRequest:(...a)=>rpc('clientRequest',...a).then(ok,bad)})})}}}""")
        p.route('**/*',lambda route:route.fulfill(content_type='text/html',body=(dest/(name+'.html')).read_text()))
        p.goto('http://localhost/'+name+fragment)
        return p
    def draw(p,selector):
        el=p.locator(selector);el.scroll_into_view_if_needed()
        box=el.bounding_box()
        cdp=p.context.new_cdp_session(p)
        for kind,x,y in [('touchStart',10,18),('touchMove',40,50),('touchMove',112,23),('touchEnd',0,0)]:
            cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=box['x']+x,y=box['y']+y)] if x else []))
        p.wait_for_function("!!Object.keys(pads).length")
    # Verify the inactive website state and the proposed consent-only link without networking.
    website=here.parent.parent/'tattoo-consent.html'
    blank=website.with_name('lovejoy-tattoo-consent-fillable.pdf')
    assert blank.read_bytes().startswith(b'%PDF')
    for endpoint in ['', 'https://script.google.com/macros/s/synthetic-test/exec']:
        w=b.new_page()
        w.route('**/*',lambda route:route.abort())
        w.set_content(website.read_text().replace("const origin = ''","const origin = '"+endpoint+"'"))
        assert w.locator('a[download][href="'+blank.name+'"]').is_visible()
        assert w.locator('#digital-intake').is_visible()==bool(endpoint)
        if endpoint:assert w.locator('#digital-intake a').get_attribute('href')==endpoint
        w.close()
    a=page('Artist',768)
    a.wait_for_function("document.querySelector('#day').value")
    a.click('#issue')
    a.wait_for_selector('#messageText')
    link=a.input_value('#messageText').splitlines()[1]
    assert link.startswith('https://script.google.com/macros/s/practice/dev#')
    code=link.split('#')[1]
    a.get_by_text('New one-time PIN').click()
    a.wait_for_function("document.querySelector('#messageText').value.length===8")
    pin=a.input_value('#messageText')
    c=page('Client',375,'#'+code)
    c.fill('#pin',pin);c.click('#begin')
    c.wait_for_selector('#review')
    assert rpc('clientRequest','verify',code,pin)['denied']
    with c.expect_file_chooser() as picker:c.get_by_role('button',name='Take a photo').click()
    picker.value.set_files(here.parent/'prototype'/'synthetic-id.jpg')
    c.wait_for_function('!!files.client_id')
    for ch in c.locator('input[type=checkbox]:visible').all():ch.check()
    draw(c,'canvas[tabindex]:visible')
    c.click('#review')
    c.click('button[type=submit]')
    c.wait_for_selector('#done')
    with c.expect_download() as original:c.click('#download')
    a.reload()
    assert a.get_by_role('link',name='Open Artist.pdf in Drive').get_attribute('href').startswith('https://drive.google.com/file/d/')
    assert not a.get_by_text('Review signed form').is_visible()
    assert rpc('originals')==['Artist.pdf','Client.pdf']
    def review():
        controls=a.locator('section').filter(has_text='Review signed form').locator('details')
        if not controls.evaluate('d=>d.open'):controls.locator('summary').click()
        a.get_by_text('Review signed form').click()
        assert a.is_disabled('#check')
        with a.expect_popup() as pdf:a.click('#folder')
        pdf.value.close()
        a.check('#check')
        draw(a,'canvas')
    review()
    other=page('Artist',768)
    other.locator('section').filter(has_text='Review signed form').locator('summary').click()
    other.get_by_text('Review signed form').click()
    other.click('#hold')
    other.wait_for_selector('text=· hold ·')
    a.click('#finish')
    a.wait_for_selector('#error:not(:empty)')
    assert rpc('originals')==['Artist.pdf','Client.pdf']
    review()
    a.click('#finish')
    a.wait_for_selector('text=· countersigned ·')
    assert all(p.evaluate('document.body.scrollWidth<=innerWidth') for p in (a,c))
    with c.expect_download() as final:c.click('#download')
    assert rpc('later')
    c.click('#download');c.wait_for_selector('#error:not(:empty)')
    a.get_by_text('Final download PIN').click()
    a.wait_for_function("document.querySelector('#messageText').value.length===8")
    c.reload();c.fill('#pin',a.input_value('#messageText'));c.click('#begin')
    c.wait_for_selector('#done')
    assert not c.is_visible('form')
    with c.expect_download() as fresh:c.click('#download')
    assert fresh.value.path().read_bytes()==final.value.path().read_bytes()
    assert rpc('inspect')
    assert original.value.path().read_bytes()==(dest/'Client.pdf').read_bytes()
    assert final.value.path().read_bytes()==(dest/'Client-final.pdf').read_bytes()
    c.click('#download');c.wait_for_selector('#error:not(:empty)')
    for name in ['Artist','Client']:
        with pymupdf.open(dest/(name+'-final.pdf')) as doc:
            assert len(doc)==2 and not doc.is_repaired
            assert str(today) in doc[1].get_text(clip=FIELDS['artist_date']['rect'])
            rect=pymupdf.Rect(*FIELDS['artist_signature']['rect'])
            assert any(p['type']=='s' and rect.contains(p['rect']) and p['rect'].height>2 for p in doc[1].get_drawings())
    server.stdin.close()
    assert server.wait()==0
    b.close()
    print('Integrated synthetic client + artist checks passed')
