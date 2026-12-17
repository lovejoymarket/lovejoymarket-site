"""Create the disabled V5 integration bundle outside the checkout."""
from pathlib import Path
import sys,base64,json,zipfile,tempfile
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'prototype'))
from build import build,FIELDS,fixture
from preview import ui,js

def package(dest):
    build(dest)
    for name in ('Portal.gs','Sign.gs'):
        (dest/name).write_bytes((here/name).read_bytes())
    # Do not expose editor smoke helpers as web RPCs.
    stage=dest/'Stage.gs'
    stage.write_text(stage.read_text().split('// Editor-only smoke check')[0]+
      '// Restricted media retrieval\nfunction readPdf_'+stage.read_text().split('function readPdf_')[1].split('// Editor only.')[0])
    manifest=dest/'appsscript.json'
    config=json.loads(manifest.read_text())
    config['oauthScopes'].append('https://www.googleapis.com/auth/userinfo.email')
    manifest.write_text(json.dumps(config,indent=2))
    css=(ui/'intake.css').read_text().replace('/unique-bold.ttf','data:font/ttf;base64,'+
        base64.b64encode((here.parent.parent/'unique-bold.ttf').read_bytes()).decode())
    head='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer">
    <meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+css+'''
    button{margin-right:.5rem}section{background:#ffffff0e;padding:1rem;border-radius:10px;margin:1rem 0}
    textarea{min-height:7rem}canvas{max-width:100%}</style><main>'''
    def page(name,body,script):
        (dest/name).write_text(head+body+'</main><script>'+script+'</script></html>')
    page('Artist.html',(here/'artist.html').read_text(),js.split('function upload(')[0]+(here/'artist.js').read_text())
    body=(ui/'index.html').read_text().split('<main>')[1].split('</main>')[0]
    body=body.replace('Before we tattoo ♡','Tattoo consent form').replace('Submit signed consent form','Submit my form')
    body=body.replace('Paperwork? Handled. ♡', 'You’re finished ♡').replace('Save my signed PDF (15 minutes)','Download my copy without ID (15 minutes)')
    body=body[:body.index('<p>')]+'''<p id="practice">Practice only. Use the supplied synthetic photo and practice strokes. Never enter personal information.</p>
    <p>Your ID photo stays in the private artist record. Your downloadable copy excludes ID photos. Bring your ID for verification. Ask Jessie for paper assistance. Never email medical information or ID images.</p>
    <div id="start">
    <label>Enter the code Jessie gave you<input id="pin" type="password" autocomplete="off" inputmode="numeric" maxlength="8"></label>
    <button id="begin">Start my form</button></div>'''+body[body.index('<p id="error"'):]
    client=js.replace('2 · Identification','2 · Upload your ID').replace('7 · Sign your name','7 · Sign with your finger')
    client=client.replace('receipt=result.receipt;',"""receipt=result.receipt;
    setTimeout(()=>{receipt=session=token=null;$('#download').disabled=true;},900000);""")
    page('Client.html',body,client+'\nfields='+json.dumps(FIELDS)+';\nconst sampleAnswers='+json.dumps(fixture(False))+';\n'+(here/'client.js').read_text())

def editor_check(dest):
    """Compile a non-deployable test with no web API, identity scope or mail sender."""
    build(dest)
    source=(here/'Portal.gs').read_text()
    # Restrict to private, editor-only functions. No user identity simulation in the web bundle.
    source=source[:source.index('function ownerOnly_')]+"""
function ownerOnly_(){ check_(environment_()==='test'); }
"""+source[source.index('function localDay_'):]
    source=source[:source.index('function notifyOwner_')]+"""
function notifyOwner_(r,save){ check_(!live_()); notification_(r); r.notice='mock'; save(); }
"""+source[source.index('function artistRequest'):]
    source=source.replace('function artistRequest(', 'function artistRequest_(').replace('function clientRequest(', 'function clientRequest_(')
    combined=source+'\n'+(here/'Sign.gs').read_text()+'\n'+(here/'EditorCheck.gs').read_text()
    assert 'doGet' not in combined and 'gmail.googleapis.com' not in combined
    (dest/'IntegrationCheck.gs').write_text(combined)

if __name__=='__main__':
    target=Path(sys.argv[1]).resolve()
    assert here.parent.parent not in target.parents
    with tempfile.TemporaryDirectory() as tmp:
        dest=Path(tmp)/'editor'
        editor_check(dest)
        with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
            for f in dest.iterdir():z.write(f,'editor/'+f.name)
            for f in [here/'README.md',here.parent/'prototype'/'synthetic-id.jpg']:z.write(f,f.name)
