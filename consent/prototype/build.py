"""Generate private editor files outside Git and reuse only synthetic fixtures."""
import json,sys
from pathlib import Path
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base.parent))
from test_intake import FIELDS,sample,today,day

def fixture(minor):
    d=sample(minor)
    d['tattoo_description']='TEST ONLY - sample design'
    d={k:v.strip() if isinstance(v,str) else v for k,v in d.items()}
    active={'always','optional','any yes','minor' if minor else 'adult'}
    return {f.get('source',k):d[f.get('source',k)] for k,f in FIELDS.items()
            if f['when'] in active and f['type'] not in ('signature','file') and k!='id_number'}

def build(dest):
    assert base.parent.parent not in dest.resolve().parents and dest.resolve()!=base.parent.parent
    dest.mkdir(exist_ok=False,mode=0o700)
    for name in ('Pdf.gs','Stage.gs','appsscript.json'):
        (dest/name).write_bytes((base/name).read_bytes())
    (dest/'Fields.gs').write_text('const FIELDS_='+json.dumps(FIELDS)+';\nconst ADULT_='+json.dumps(fixture(False))+';\n')
if __name__=='__main__':build(Path(sys.argv[1]))
