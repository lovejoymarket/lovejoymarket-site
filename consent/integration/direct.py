"""Build the private practice package or an explicitly requested client release candidate."""
from bundle import build,here,Path,js,FIELDS,fixture,ui,json,zipfile,tempfile,sys
from screens import glass,css,readings,screens
import argparse,re
import hashlib

def direct(dest, release_candidate=False):
    build(dest)
    stage=dest/'Stage.gs'
    s=stage.read_text()
    stage.write_text(s[:s.index('// Run only')]+s[s.index('function root_'):s.index('function key_')]+
        s[s.index('function secret_'):s.index('function issue_')]+s[s.index('function ensure_'):s.index('function verify_')]+
        s[s.index('function examplePhoto_'):s.index('// Editor-only smoke')])
    versions={k:hashlib.sha256(json.dumps(v).encode()).hexdigest() for k,v in readings.items()}
    (dest/'Direct.gs').write_text('const READINGS_='+json.dumps(list(versions.values()))+';\n'+(here/'Direct.gs').read_text())
    if release_candidate:
        source = (dest / 'Direct.gs').read_text()
        guard = 'const RELEASE_=false;'
        if source.count(guard) != 1:
            raise ValueError('Expected one practice release guard')
        source=source.replace(guard,'const RELEASE_=true;')
        # No practice storage fallback or synthetic image substitution on public URLs.
        source=source.replace('test:!live_()', 'test:false')
        for end in ("      stage='SIGNATURE';","      stage='VALIDATION';"):
            start=source.index('      if(!r.live){')
            source=source[:start]+source[source.index(end,start):]
        source='\n'.join(line for line in source.splitlines() if 'if(!r.live)check_' not in line)
        (dest/'Direct.gs').write_text(source+'\n')
        helpers=stage.read_text()
        stage.write_text(helpers[:helpers.index('function root_')] +
            'function root_(){return productionRoot_();}\n' +
            helpers[helpers.index('function locked_'):helpers.index('function examplePhoto_')])
        assets=dest/'Fields.gs'
        assets.write_text('\n'.join(line for line in assets.read_text().splitlines()
            if not line.startswith(('const ADULT_=', 'const GUARDIAN_=', 'const TEST_', 'const PIXELS_=')))+'\n')
    client=js[:js.index('form.onsubmit=')]
    # Use the exact server limits in the touch pad before enabling review.
    pdf=(dest/'Pdf.gs').read_text()
    validator=pdf[pdf.index('function stroke_'):pdf.index('function validate_')]
    client+='\nfunction check_(ok){if(!ok)throw Error();}\n'+validator
    start=client.index('    if(right-left>24')
    end=client.index('    changed();',start)
    client=client[:start]+"""    // A single pointer-down has no line segment and draws no ink.
    strokes=strokes.filter(path=>path.length>=2);
    try{
      stroke_(strokes);
      pads[key]=strokes;
      label.textContent='Signature captured ♡ ';
    }catch{
      delete pads[key];
      label.textContent='Draw a clear signature. If needed, clear it and sign again. ';
    }
"""+client[end:]
    client=client.replace("function collect(){","function collect(step){").replace("if(node.hidden)continue;","if(node.hidden || (step && node.parentElement.dataset.step!==String(step)))continue;")
    client=client.replace("input.readOnly=true;","input.min=session.today;").replace(" Ask Jessie for a new code if needed.","")
    client=client.replace("  const years=age(session.day)", "  session.day=inputs.appointment_date.value||session.today;\n  const years=age(session.day)")
    client=client.replace("group.hidden=!title", "group.hidden=Number(group.dataset.step)!==position||!title")
    client=client.replace("$('#summary').scrollIntoView();","move(5);")
    client=client.replace("inputs[k].focus();","if(!step)move(Number(nodes[k].parentElement.dataset.step));inputs[k].focus();")
    body=(here/'direct.html').read_text()
    style=(ui/'intake.css').read_text().split('\n',1)[1]
    constants=dict(fields=FIELDS,example=fixture(False),readings=readings,versions=versions,steps=[[s[1],s[2]] for s in screens])
    browser=(here/'direct.js').read_text()
    if release_candidate:
        del constants['example']
        browser=browser[:browser.index('    if(v.test){')]+browser[browser.index('    move(1);'):]
    data='\n'.join('const '+k+'='+json.dumps(v)+';' for k,v in constants.items() if k!='fields')
    data+='\nfields='+json.dumps(FIELDS)+';'
    (dest/'Form.html').write_text(body.replace('/*STYLE*/',style+glass+css).replace('/*SCRIPT*/',client+data+browser))

    if release_candidate:
        server='\n'.join(f.read_text() for f in dest.glob('*.gs'))
        public=set(re.findall(r'^function (\w*[a-zA-Z0-9])\(',server,re.M))
        if public!={'doGet','beginForm','submitForm'} or any(t in server for t in
                ['Picker','prepareConsentStorage_', 'examplePhoto_', 'ADULT_', 'synthetic-only']):
            raise ValueError('Unexpected release surface')
        manifest=dest/'appsscript.json'
        config=json.loads(manifest.read_text())
        if sorted(config['oauthScopes'])!=['https://www.googleapis.com/auth/'+name for name in ('drive.file','script.external_request')]:
            raise ValueError('Unexpected OAuth permission')
        config['webapp']={'access':'ANYONE_ANONYMOUS','executeAs':'USER_DEPLOYING'}
        manifest.write_text(json.dumps(config,indent=2))

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--release-candidate', action='store_true', help='Prepare the separate client project. Live intake still requires approved-live mode and verified private storage.')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        dest=Path(tmp)/'project'
        direct(dest, release_candidate=args.release_candidate)
        with zipfile.ZipFile(args.output,'w',zipfile.ZIP_DEFLATED) as z:
            for f in dest.iterdir():z.write(f,'project/'+f.name)
            if not args.release_candidate:
                for f in [here/'DIRECT.md',here.parent/'prototype'/'synthetic-id.jpg']:z.write(f,f.name)
