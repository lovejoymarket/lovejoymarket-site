"""Offline Chromium and PDF inspection. No remote services."""
from build import base,build,fixture,day,today,FIELDS
from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,json,tempfile,pymupdf,base64

ui=base.parent/'ui'
js=(ui/'intake.js').read_text()
# Adapt the existing canvas to transmit only bounded integer coordinates.
js=js[:js.index('function api(')]+js[js.index('function button('):]
js=js[:js.index('function upload(')]+js[js.index('function section('):]
js=js.replace('let pointer,left','let strokes=[],pointer,left').replace('ctx.clearRect','strokes=[];ctx.clearRect')
js=js.replace('return [x,y];','const p=[Math.round(x),Math.round(y)]; strokes.at(-1).push(p);return p;')
js=js.replace('ctx.beginPath();','strokes.push([]);ctx.beginPath();').replace('pad.toDataURL()','strokes')
js=js.replace("if(f.type==='file')return upload(node,k);","").replace("if(['artist only'", "if(f.type==='file'||k==='id_number')return;\n    if(['artist only'")
js=js[:js.index("$('#begin').onclick")]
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
    assert not page.locator('input[type=file]').count()
    pad=page.locator('canvas:visible')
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
    guardian=dict(fixture(True),client_signature=adult['client_signature'],guardian_signature=[[[10,10],[120,140],[200,70]]])
    result=subprocess.run(['node','check.cjs'],cwd=base,input=json.dumps(dict(dir=str(dest),day=str(day),
        today=str(today),adult=adult,guardian=guardian)),text=True,stdout=subprocess.PIPE,check=True)
    out=json.loads(result.stdout)
    page.evaluate("""b=>{window.api=async()=>new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'application/pdf'});
      document.querySelector('#done').hidden=false;}""",out['pdf'])
    with page.expect_download() as dl:page.click('#download')
    assert dl.value.path().read_bytes()==base64.b64decode(out['pdf'])
    for minor,raw in [(False,dl.value.path().read_bytes()),(True,out['guardian'].encode())]:
        doc=pymupdf.open(stream=raw,filetype='pdf')
        text=' '.join(p.get_text() for p in doc)
        assert 'Client signature' in text and ('Guardian signature' in text)==minor
        last=doc[-1]
        y=last.search_for('Artist signature')[0].y1
        assert last.search_for('Artist date') and not last.get_text(clip=(0,y+2,612,792)).strip()
        paths=last.get_drawings()
        assert len(paths)==(4 if minor else 3)
        assert all(p['rect'].y1<y for p in paths[:-2]) and all(p["rect"].height==0 for p in paths[-2:])
    browser.close()
    print('Synthetic prototype checks passed')
