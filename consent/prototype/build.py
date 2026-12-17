"""Build editor assets in a private directory outside the repository."""
import json,sys,zlib,gzip,base64
from pathlib import Path
from fontTools.ttLib import TTFont
from PIL import Image
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base.parent))
from test_intake import FIELDS as ORIGINAL,sample,today,day

layout=json.loads((base/'layout.json').read_text())
FIELDS={k:dict(f) for k,f in ORIGINAL.items() if not k.startswith('id_')}
for key,f in FIELDS.items():
    if key in layout['fields']:
        page,*rect,kind=layout['fields'][key]
        f.update(page=page+1,rect=rect)
    if f['type']=='file':
        f['label']=('Guardian' if key.startswith('guardian') else 'Client')+' government-issued ID photo'

def fixture(minor):
    d=sample(minor)
    d.update(first='Taylor',last='Sample',printed_name='Taylor Sample',preferred_name='Zoë',booking='',
        screen_2='no',artist='Jessie',instagram='',street='42 Sample Lane',city_state_zip='Example, IN 00000',
        emergency_name='Example Contact',tattoo_placement='Left forearm',tattoo_size='4 × 2 inches',
        tattoo_description='Botanical linework with a crescent moon and two small stars.',
        medical_explanation='Synthetic disclosure for testing. Please review before the appointment.',
        relationship='Parent')
    d={k:v.strip() if isinstance(v,str) else v for k,v in d.items()}
    active={'always','optional','any yes','minor' if minor else 'adult'}
    return {f.get('source',k):d[f.get('source',k)] for k,f in FIELDS.items()
            if f['when'] in active and f['type'] not in ('signature','file')}

def font():
    path=Path('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf')
    f=TTFont(path)
    glyphs={chr(c):[f.getGlyphID(n),round(f['hmtx'][n][0]*1000/f['head'].unitsPerEm)]
            for c,n in f.getBestCmap().items() if c<=65535}
    return dict(glyphs=glyphs,length=path.stat().st_size,hex=zlib.compress(path.read_bytes()).hex())

def build(dest):
    assert base.parent.parent not in dest.resolve().parents and dest.resolve()!=base.parent.parent
    dest.mkdir(exist_ok=False,mode=0o700)
    for name in ('Pdf.gs','Stage.gs','appsscript.json'):
        (dest/name).write_bytes((base/name).read_bytes())
    im=Image.open(base/'synthetic-id.jpg').convert('RGB')
    photo=dict(width=im.width,height=im.height,hex=im.tobytes().hex())
    compressed=base64.b64encode(gzip.compress(photo.pop("hex").encode(),mtime=0)).decode()
    assets=dict(FIELDS_=FIELDS,ADULT_=fixture(False),GUARDIAN_=fixture(True),LAYOUT_=layout,
                FONT_=font(),TEST_STROKES_=json.loads((base/'synthetic-strokes.json').read_text()),TEST_PHOTO_=photo,PIXELS_=compressed)
    license=next(Path('/usr/share/doc').glob('fonts-liberation*/copyright')).read_text()
    with (dest/'Fields.gs').open('w') as out:
        out.write('/* '+license.replace('*/','* /')+' */\n')
        for k,v in assets.items():
            out.write('const '+k+'='+json.dumps(v,separators=(',',':'))+';\n')
if __name__=='__main__':build(Path(sys.argv[1]))
