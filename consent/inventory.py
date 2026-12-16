"""Regenerate the shared field inventory only after reviewing a new blank form."""
from pathlib import Path
import hashlib,json,pymupdf as pdf
root=Path(__file__).resolve().parent
raw=(root.parent/'lovejoy-tattoo-consent-fillable.pdf').read_bytes()
doc=pdf.open(stream=raw,filetype='pdf')
one,two=[p.get_text().splitlines() for p in doc]
fields={}
def add(k,label,kind='text',when='always',limit=120,target='supplement'):
    fields[k]=dict(label=label,type=kind,when=when,limit=limit,target=target)
for p in doc:
    for w in p.widgets():
        k=w.field_name
        add(k,k.replace('_',' ').title(),target=k)
        fields[k].update(page=p.number+1,rect=list(w.rect),widget=w.field_type_string)
assert len(fields)==63
for k,label in zip(fields,one[3:13]+one[14:18]+one[21:24]+['Session Count','of','Tattoo Description']):
    fields[k]['label']=label
for i,label in enumerate(one[-16:-1]):
    fields[f'med_{i}'].update(type='radio',label=label)
for i,label in enumerate(l for l in two if l.endswith('?')):
    for choice in ['yes','no']:
        fields[f'screen_{choice}_{i}'].update(type='radio',label=label,source='screen_'+str(i))
for i,label in enumerate(two[two.index('PLEASE INITIAL EACH STATEMENT')+1:two.index('PHOTO & SOCIAL MEDIA RELEASE')]):
    fields[f'initial_{i}'].update(label=label,type='initials',limit=4,when='adult' if not i else 'always')
for k,l in zip(['photo_yes','photo_no'],two[-12:-10]):
    fields[k].update(type='radio',source='photo',label=l)
fields['medical_explanation'].update(label=one[-1],when='any yes',type='textarea',limit=2400)
fields['tattoo_description'].update(type='textarea',limit=1200)
for k in ['preferred_name','instagram']:fields[k]['when']='optional'
for k in ['session_current','session_total']:fields[k].update(type='number',limit=3)
for k in ['phone','emergency_phone']:fields[k]['type']='tel'
for k in ['appointment_date','dob','client_date','id_expiration']:fields[k]['type']='date'
fields['email'].update(type='email',limit=254)
fields['full_name'].update(when='computed',source='first + last')
fields['client_signature']['type']='signature'
for k in ['artist_signature','artist_date']:fields[k]['when']='artist only'
for k,l in [('first','Legal first name'),('last','Legal last name'),('artist','Tattoo artist')]:add(k,l)
add('booking','Name used when booking, if different',when='optional')
add('client_id','Government Issued ID Upload','file',target='private file')
add('guardian','Parent or legal guardian’s legal name','text','minor')
add('relationship','Relationship to client','text','minor')
add('contact','Guardian phone number','tel','minor')
add('guardian_id','Guardian government-issued ID','file','minor',target='private file')
add('authority','I am the parent or legal guardian, have authority to consent, and give written permission for the tattoo described here. I will attend in person with identification and any required proof of guardianship.','check','minor')
add('guardian_intent','I intend my electronic signature to serve as my signature on this consent.','check','minor')
add('guardian_signature','Guardian signature','signature','minor')
add('guardian_date','Guardian signature date','date','minor')
add('release',' '.join(two[-9:-6]),'check')
add('intent','I have reviewed this form and intend my electronic signature to serve as my signature on this consent.','check')
(root/'ui/map.json').write_text(json.dumps(dict(hash=hashlib.sha256(raw).hexdigest(),fields=fields),ensure_ascii=False,indent=2)+'\n')
