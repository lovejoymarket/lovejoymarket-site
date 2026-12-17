"""Offline Chromium and PDF inspection. No remote services."""
from build import base,build,fixture,day,today,FIELDS
from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,json,tempfile,pymupdf,base64

from preview import ui,js,preview
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    dest=Path(tmp)/'editor'
    build(dest)
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':375,'height':810},has_touch=True)
    page.set_default_timeout(4000)
    html=(ui/'index.html').read_text().replace('<script src="intake.js"></script>','')
    page.set_content(html)
    page.add_style_tag(content=(ui/'intake.css').read_text())
    page.add_script_tag(content=js)
    page.evaluate("""arg=>{
      fields=arg.fields;session=arg.session;document.querySelector('#start').hidden=true;build();
      inputs.dob.value=arg.data.dob;form.elements.med_0.value='yes';changed();
      for(const [k,v] of Object.entries(arg.data)){
        const i=inputs[k];
        if(i.type==='radio')form.elements[k].value=v;
        else if(i.type==='checkbox')i.checked=v;
        else i.value=v;
      }
      changed();
    }""",dict(fields=FIELDS,session=dict(today=str(today),day=str(day),minorAllowed=False),data=fixture(False)))
    assert page.evaluate("!Object.keys(inputs).some(k=>k.startsWith('id_'))")
    picker=page.locator('input[type=file]:visible')
    picker.set_input_files(dict(name='bad.pdf',mimeType='application/pdf',buffer=b'%PDF'))
    assert page.evaluate('!files.client_id')
    picker.set_input_files(base/'synthetic-id.jpg')
    page.wait_for_function('!!files.client_id')
    page.get_by_text('Remove photo',exact=True).first.click()
    assert page.evaluate('!files.client_id')
    with page.expect_file_chooser() as take:
        page.get_by_role('button',name='Take a photo').click()
    assert take.value.element.get_attribute('capture')=='environment'
    take.value.set_files(base/'synthetic-id.jpg')
    page.wait_for_function('!!files.client_id')
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    pad=page.locator('canvas[tabindex]:visible')
    pad.scroll_into_view_if_needed()
    box=pad.bounding_box()
    cdp=page.context.new_cdp_session(page)
    for name,x,y in [('touchStart',15,50),('touchMove',80,15),('touchMove',130,45),('touchEnd',0,0)]:
        cdp.send('Input.dispatchTouchEvent',dict(type=name,touchPoints=[dict(x=box['x']+x,y=box['y']+y)] if x else []))
    page.click('#review')
    assert page.is_visible('#summary') and page.evaluate('document.body.scrollWidth<=innerWidth')
    adult=page.evaluate('collect()')
    page.fill('input[autocomplete=given-name]','Edited')
    assert page.is_hidden('#summary') and page.evaluate('!pads.client_signature && !inputs.intent.checked')
    guardian=dict(fixture(True),client_id=adult['client_id'],guardian_id=adult['client_id'],client_signature=adult['client_signature'],guardian_signature=[[[10,10],[120,140],[200,70]]])
    result=subprocess.run(['node','check.cjs'],cwd=base,input=json.dumps(dict(dir=str(dest),day=str(day),
        today=str(today),adult=adult,guardian=guardian)),text=True,stdout=subprocess.PIPE,check=True)
    out=json.loads(result.stdout)
    page.evaluate("""b=>{window.api=async()=>new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'application/pdf'});
      document.querySelector('#done').hidden=false;}""",out['pdf'])
    with page.expect_download() as dl:page.click('#download')
    assert dl.value.path().read_bytes()==base64.b64decode(out['pdf'])
    import os
    for key in ['artist','sample','sampleClient','sampleGuardian','pdf','guardian','guardianClient','extended']:
        raw=dl.value.path().read_bytes() if key=='pdf' else out[key].encode()
        doc=pymupdf.open(stream=raw,filetype='pdf')
        text=' '.join(p.get_text() for p in doc)
        minor=key.startswith('guardian') or key=='sampleGuardian'
        assert 'Client Signature' in text and ('Guardian signature' in text)==minor
        assert 'Jotform' not in text and not doc.embfile_count()
        assert len(doc)==(3 if minor else 2) or key=='extended'
        if key=='extended':
            assert 'Αλίκη Петрова' in text and 'FIN' in text and 'END' in text
            assert text.count('Línea')==399 and text.count('W')>=1197
        else:assert 'Taylor Sample' in text and 'Zoë' in text
        for k in ['artist_signature','artist_date']:
            rect=pymupdf.Rect(*FIELDS[k]['rect'])
            assert not doc[1].get_text(clip=rect).strip()
            assert not any(p['rect'].intersects(rect) and p['type']=='s' for p in doc[1].get_drawings())
        assert any(p['type']=='s' and p['rect'].height>5 and pymupdf.Rect(*FIELDS['client_signature']['rect']).contains(p['rect']) for p in doc[1].get_drawings())
        assert 'TS' in text and 'JESSICA LOVEJOY TATTOOS' in text
        assert any(p['type']=='s' and pymupdf.Rect(*FIELDS['med_0']['rect']).contains(p['rect']) for p in doc[0].get_drawings())
        if minor:
            assert 'N/A' in text and 'guardian' in text
            assert any(p['type']=='s' and p['rect'].height>5 for p in doc[2].get_drawings())
        images=[i for p in doc for i in p.get_image_info()]
        if key in ['artist','sample','guardian','sampleGuardian']:
            assert len(images)==1+minor
            for i in images:
                r=pymupdf.Rect(i['bbox'])
                assert abs(r.width/r.height-i['width']/i['height'])<.001
            assert pymupdf.Rect(205,304,425,441).contains(pymupdf.Rect(images[0]['bbox']))
            if minor:
                assert pymupdf.Pixmap(doc,doc[2].get_images()[0][0]).samples==pymupdf.Pixmap(doc,doc[0].get_images()[0][0]).samples
            if key=='artist':
                pix=pymupdf.Pixmap(doc,doc[0].get_images()[0][0])
                assert pix.samples.hex()==adult['client_id']['hex']
        else:
            assert not images and b'/Subtype /Image' not in raw and adult['client_id']['hex'][:500].encode() not in raw
        if os.getenv('SAMPLE_OUT'):
            (Path(os.environ['SAMPLE_OUT'])/(key+'.pdf')).write_bytes(raw)
    offline=dest/'Try-it.html'
    preview(dest,offline)
    page.route('http://localhost/**',lambda route:route.fulfill(content_type='text/html',body=offline.read_text()))
    page.on('pageerror',lambda err: print(str(err)[:120]))
    page.goto('http://localhost/Try-it.html')
    page.click('#example')
    page.click('#review')
    with page.expect_download() as saved:page.click('#save')
    assert saved.value.path().read_bytes().startswith(b'%PDF')
    page.click('#switch')
    page.click('#example')
    page.click('#review')
    with page.expect_download() as saved:page.click('#save')
    with pymupdf.open(saved.value.path()) as preview_doc:
        assert len(preview_doc)==3 and preview_doc[2].get_images()
    browser.close()
    print('Synthetic prototype checks passed')
