"""Build a local synthetic-only preview with no network endpoints."""
from build import base,day,today
import base64
ui=base.parent/'ui'
js=(ui/'intake.js').read_text()
# Adapt the existing canvas to transmit only bounded integer coordinates.
js=js[:js.index('function api(')]+js[js.index('function button('):]
js=js[:js.index('function upload(')]+(base/'photo.js').read_text()+js[js.index('function section('):]
js=js.replace('let pointer,left','let strokes=[],pointer,left').replace('ctx.clearRect','strokes=[];ctx.clearRect')
js=js.replace('return [x,y];','const p=[Math.round(x),Math.round(y)]; strokes.at(-1).push(p);return p;')
js=js.replace('ctx.beginPath();','strokes.push([]);ctx.beginPath();').replace('pad.toDataURL()','strokes')

js=js[:js.index("$('#begin').onclick")]
js=js.replace("    if(k==='id_expiration')input.min=session.day;",'')
js=js.replace("node.querySelector('button').click();","i.resetPhoto();")
js=js.replace("i.value?.trim()", "i.value?.trim().normalize('NFC')")

def preview(dest,path):
    css=(ui/'intake.css').read_text().replace('/unique-bold.ttf','data:font/ttf;base64,'+
        base64.b64encode((base.parent.parent/'unique-bold.ttf').read_bytes()).decode())
    form=(ui/'index.html').read_text().split('<p id="error"')[1].split('<button type="submit">')[0]
    local=js[:js.index('form.onsubmit=')]
    script=(dest/'Fields.gs').read_text()+'\n'+(dest/'Pdf.gs').read_text()+'\n'+local+'\n'+(base/'demo.js').read_text()
    from PIL import Image
    pixels=Image.open(base/'synthetic-id.jpg').convert('RGB').tobytes().hex()
    script=script.replace('const img=TEST_PHOTO_;',"const img={...TEST_PHOTO_,hex:'"+pixels+"'};")
    script=script.replace('TODAY_FIXTURE',str(today)).replace('DAY_FIXTURE',str(day))
    path.write_text('''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data: blob:; form-action 'none'; base-uri 'none'">
<title>LoveJoy • Practice paperwork</title>
<style>'''+css+'''</style><main><h1>Practice paperwork ♡</h1>
<p>Offline sample only. Use the included test image or a photo of a drawing. Never use real IDs, signatures or personal information. Nothing is submitted.</p>
<a id="switch"></a><button id="example" type="button">Fill sample photos and signatures</button>
<p id="error"'''+form+'''<button id="save" type="button">Download artist sample</button>
<button id="client" type="button">Download client sample</button></section>
<p id="status" role="status"></p></form></main><script>'''+script+'''</script></html>''')
