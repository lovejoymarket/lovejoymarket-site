"""Build only the standalone, disabled direct consent project outside Git."""
from bundle import build,here,Path,js,FIELDS,fixture,ui,json,zipfile,tempfile,sys
from screens import glass,css,readings,screens
import hashlib

def direct(dest):
    build(dest)
    stage=dest/'Stage.gs'
    s=stage.read_text()
    stage.write_text(s[:s.index('// Run only')]+s[s.index('function root_'):s.index('function key_')]+
        s[s.index('function secret_'):s.index('function issue_')]+s[s.index('function ensure_'):s.index('function verify_')]+
        s[s.index('function examplePhoto_'):s.index('// Editor-only smoke')])
    versions={k:hashlib.sha256(json.dumps(v).encode()).hexdigest() for k,v in readings.items()}
    (dest/'Direct.gs').write_text('const READINGS_='+json.dumps(list(versions.values()))+';\n'+(here/'Direct.gs').read_text())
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
    data='\n'.join('const '+k+'='+json.dumps(v)+';' for k,v in constants.items() if k!='fields')
    data+='\nfields='+json.dumps(FIELDS)+';'
    (dest/'Form.html').write_text(body.replace('/*STYLE*/',style+glass+css).replace('/*SCRIPT*/',client+data+(here/'direct.js').read_text()))

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        dest=Path(tmp)/'project'
        direct(dest)
        with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED) as z:
            for f in dest.iterdir():z.write(f,'project/'+f.name)
            for f in [here/'DIRECT.md',here.parent/'prototype'/'synthetic-id.jpg']:z.write(f,f.name)
