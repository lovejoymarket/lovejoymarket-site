import base64, hashlib, io, json, re, unicodedata
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import pymupdf as pdf
from PIL import Image, ImageOps

ROOT=Path(__file__).resolve().parent
MAP=json.loads((ROOT/'ui/map.json').read_text())
FIELDS=MAP['fields']
TEMPLATE=(ROOT.parent/'lovejoy-tattoo-consent-fillable.pdf').read_bytes()
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
ZONE=ZoneInfo('America/Indiana/Indianapolis')
def sha(data):
    return hashlib.sha256(data).hexdigest()

def require(ok):
    if not ok: raise ValueError('Invalid intake')

def age(dob,day):
    return day.year-dob.year-((day.month,day.day)<(dob.month,dob.day))

def image(value,signature=False):
    raw=base64.b64decode(value.split(',',1)[1],validate=True)
    require(0<len(raw)<=(300000 if signature else 5000000))
    if raw.startswith(b'%PDF-') and not signature:
        with pdf.open(stream=raw,filetype='pdf') as doc:
            require(not doc.needs_pass and 1<=len(doc)<=2 and not doc.is_repaired)
            pages=[]
            for p in doc:
                require(80<=min(p.rect.width,p.rect.height) and max(p.rect.width,p.rect.height)<=2000)
                pix=p.get_pixmap(matrix=pdf.Matrix(2,2),colorspace=pdf.csRGB,alpha=False)
                pages.append(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))
            # Keep only the rendered pages. No scripts, embedded files or original metadata.
            out=io.BytesIO()
            pages[0].save(out,'PDF',save_all=True,append_images=pages[1:],quality=95)
            return 'pdf',out.getvalue()
    require(raw.startswith((b'\xff\xd8\xff',b'\x89PNG\r\n\x1a\n')))
    with Image.open(io.BytesIO(raw),formats=['PNG','JPEG']) as src:
        require(src.width*src.height<=16000000 and getattr(src,'n_frames',1)==1)
        require(min(src.size)>=(60 if signature else 300))
        if signature: require(src.format=='PNG' and src.size==(900,240))
        rgba=ImageOps.exif_transpose(src).convert('RGBA')
        im=Image.new('RGB',rgba.size,'white')
        im.paste(rgba,mask=rgba.getchannel('A'))
        if signature:
            mask=im.convert('L').point(lambda x:255 if x<140 else 0)
            rect=mask.getbbox()
            require(rect and rect[2]-rect[0]>=24 and rect[3]-rect[1]>=6 and
                    75<mask.histogram()[255]<im.width*im.height*.35)
            im=im.crop(rect)
        out=io.BytesIO()
        im.save(out,'PNG' if signature else 'JPEG',quality=95)
        return ('png' if signature else 'jpg'),out.getvalue()

def validate(data,appointment,today):
    require(isinstance(data,dict) and len(data)<=100)
    dob=date.fromisoformat(data['dob'])
    day=date.fromisoformat(appointment)
    require(dob<today<=day and age(dob,today)<=120 and data['appointment_date']==appointment)
    minor=age(dob,day)<18
    require(minor or age(dob,today)>=18)
    active={'always','optional'}
    if minor: active.add('minor')
    else: active.add('adult')
    if any(v=='yes' for k,v in data.items() if k.startswith(('med_','screen_'))):active.add('any yes')
    clean,files,signatures={},{},{}
    for key,item in FIELDS.items():
        if item['when'] not in active:continue
        k=item.get('source',key)
        if k in clean:continue
        v=data.get(k,'')
        kind=item['type']
        if kind=='check':
            require(v is True)
        elif kind in ['file','signature']:
            ext,content=image(v,kind=='signature')
            if kind=='signature':signatures[k]=content
            else:files[k.title().replace('_Id','_ID')+'.'+ext]=content
            continue
        else:
            require(isinstance(v,str))
            v=unicodedata.normalize('NFC',v.strip())
            require(len(v)<=item['limit'] and (v or item['when']=='optional'))
            require(all(c.isprintable() or (kind=='textarea' and c=='\n') for c in v))
            if kind=='radio':require(v in ['yes','no'])
            if kind=='initials':require(v.isalpha())
            if kind=='email':require(re.fullmatch(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+',v))
            if kind=='tel':require(re.fullmatch(r'[0-9 +().-]+',v) and 7<=sum(c.isdigit() for c in v)<=16)
            if kind=='number':require(v.isdecimal() and int(v)>0)
            if kind=='date' and k.endswith('_date') and k!='appointment_date':require(v==today.isoformat())
        clean[k]=v
    require(date.fromisoformat(clean['id_expiration'])>=day)
    require(int(clean['session_current'])<=int(clean['session_total']))
    if minor:require(signatures['client_signature']!=signatures['guardian_signature'])
    clean.update(full_name=clean['first']+' '+clean['last'],age=age(dob,day),minor=minor,
                 minor_today=age(dob,today)<18,clarify='any yes' in active)
    return clean,files,signatures

def complete(d,signatures,ref,timestamp):
    require(sha(TEMPLATE)==MAP['hash'])
    doc=pdf.open(stream=TEMPLATE,filetype='pdf')
    font=pdf.Font(fontfile=FONT)
    notes=[]
    for p in doc:
        for w in p.widgets():
            k=w.field_name
            spec=FIELDS[k]
            if k.startswith('artist_') or k=='client_signature':continue
            if w.field_type==pdf.PDF_WIDGET_TYPE_CHECKBOX:
                value=d[spec.get('source',k)]
                w.field_value=w.on_state() if value==('no' if '_no' in k else 'yes') else 'Off'
            else:
                v=d.get(k,'N/A' if k=='initial_0' else '')
                if not v:continue
                size=8 if k.startswith('initial_') else 9
                if not v.isascii() or '\n' in v or pdf.get_text_length(v,fontsize=size)>w.rect.width-5:
                    notes.append((spec['label']+' ('+k+')',v))
                    v='See '+str(len(notes))
                    if w.rect.width<40:v='#'+str(len(notes))
                w.text_fontsize=size
                w.field_value=v
            w.update()
    doc.bake(annots=True,widgets=True)
    doc[1].insert_image(pdf.Rect(*FIELDS['client_signature']['rect']),stream=signatures['client_signature'])
    page=None
    y=800
    def room(height):
        nonlocal page,y
        if y+height>748:
            page=doc.new_page(width=612,height=792)
            page.insert_font(fontname='body',fontfile=FONT)
            page.insert_text((40,40),'LoveJoy Market   /   Consent supplement   /   '+ref,fontsize=13)
            y=65
    def write(text):
        nonlocal y
        import textwrap
        for para in text.split('\n'):
            para='\n'.join(textwrap.wrap(para,width=80,replace_whitespace=False,drop_whitespace=True))
            line=''
            for char in para:
                if char=='\n':
                    room(16)
                    page.insert_text((40,y),line,fontsize=10,fontname='body')
                    y+=15
                    line=''
                    continue
                require(font.has_glyph(ord(char)))
                if font.text_length(line+char,fontsize=10)>525:
                    room(16)
                    page.insert_text((40,y),line,fontsize=10,fontname='body')
                    y+=15
                    line=''
                line+=char
            room(16)
            page.insert_text((40,y),line,fontsize=10,fontname='body')
            y+=15
    write('Submitted '+timestamp+'   /   Pending artist review')
    write('Age at appointment '+str(d['age'])+'   /   Minor at submission '+str(d['minor_today']))
    write('Identification stored separately. In-person verification required.')
    if d['clarify']:write('Health answers require private discussion before service.')
    if d['minor']:write('Adult age statement inapplicable. Guardian presence and artist review required.')
    for k,spec in FIELDS.items():
        if spec['target']=='supplement' and d.get(k):
            write(spec['label']+' — '+('Acknowledged' if d[k] is True else d[k]))
    for key,sig in signatures.items():
        room(94)
        write(FIELDS[key]['label']+'  /  '+d['guardian' if key=='guardian_signature' else 'printed_name'])
        room(70)
        page.insert_image(pdf.Rect(40,y,320,y+62),stream=sig)
        y+=72
    for i,(label,value) in enumerate(notes,1):
        write('Continuation #'+str(i)+' — '+label)
        write(value)
    doc.subset_fonts()
    result=doc.tobytes(garbage=4,deflate=True)
    doc.close()
    return result
