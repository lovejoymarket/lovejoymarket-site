import os,tempfile,unittest,copy,io,base64,json,sys
from unittest.mock import patch
from cryptography.fernet import Fernet
from PIL import Image,ImageDraw
from datetime import timedelta
tmp=tempfile.TemporaryDirectory()
os.environ.update(CONSENT_PRIVATE=tmp.name,CONSENT_MODE='synthetic',
    CONSENT_KEY=Fernet.generate_key().decode(),CONSENT_PARENT='http://localhost:8100',CONSENT_ORIGIN='http://localhost:8100')
import server as s
from forms import *
today=datetime.now(ZONE).date()
day=today+timedelta(days=15)
def fake(n=0,fmt='PNG'):
    im=Image.new('RGB',(900,240) if n else (800,500),'white')
    draw=ImageDraw.Draw(im)
    draw.text((40,60),'TEST ONLY '+('SIGNATURE' if n else 'SYNTHETIC ID'),fill='black',font_size=46)
    if n:draw.line([(50,160),(100,130),(200,210),(250,130+n*18),(410,190)],fill='navy',width=7)
    buf=io.BytesIO()
    im.save(buf,fmt)
    return 'data:;base64,'+base64.b64encode(buf.getvalue()).decode()

def sample(minor):
    d={k:'TEST' for k in FIELDS}
    for k,f in FIELDS.items():
        if f['type']=='radio':d[f.get('source',k)]='no'
        if f['type']=='check':d[k]=True
        if f['type']=='tel':d[k]='3175550100'
        if f['type']=='initials':d[k]='TS'
    d.update(first='Taylor',last='Synthetic',printed_name='Taylor Synthetic',guardian='Sample Guardian',
        client_id=fake(),guardian_id=fake(),client_signature=fake(1),guardian_signature=fake(2),
        dob=str(date(day.year-(16 if minor else 30),1,1)),appointment_date=str(day),id_expiration=str(day+timedelta(days=365)),
        client_date=str(today),guardian_date=str(today),session_current='1',session_total='2',
        tattoo_description='TEST ONLY • sample design',email='sample@example.org',photo='no' if minor else 'yes',
        med_0='yes',screen_2='yes',medical_explanation='Synthetic explanation. '*16,street='Sample street '*8)
    return d

class Tests(unittest.TestCase):
    def test_form(self):
        for minor in [False,True]:
            data=sample(minor)
            d,files,sigs=validate(data,str(day),today)
            self.assertEqual('guardian' in d,minor)
            self.assertEqual(len(files),1+minor)
            blob=complete(d,sigs,'SYNTHETIC-TEST','TEST ONLY')
            with pdf.open(stream=blob,filetype='pdf') as doc:
                self.assertFalse(any(list(p.widgets()) for p in doc))
                text=''.join(p.get_text() for p in doc)
                self.assertIn('Taylor Synthetic',text)
                self.assertIn('Continuation',text)
                self.assertGreaterEqual(len(doc),3)
            if os.getenv('SAMPLE_OUT'):
                (Path(os.environ['SAMPLE_OUT'])/('Sample-minor.pdf' if minor else 'Sample-adult.pdf')).write_bytes(blob)
    def test_invalid(self):
        data=sample(True)
        for k in ('guardian_signature','guardian_id','client_id','initial_2','med_2','medical_explanation',
                  'client_signature','authority','intent','release','guardian_intent','photo'):
            with self.subTest(k=k), self.assertRaises((ValueError,IndexError)):
                validate({**data,k:''},str(day),today)
        for edits in [dict(guardian_signature=data['client_signature']),dict(dob=str(day)),dict(dob='2020-02-30'),
                      dict(client_id='data:,YmFk'),dict(client_id='data:,'+'YWFh'*1700000)]:
            with self.assertRaises(ValueError):validate({**data,**edits},str(day),today)
        self.assertEqual(age(date(2008,3,1),date(2026,2,28)),17)
        self.assertEqual(age(date(2008,3,1),date(2026,3,1)),18)
        self.assertEqual(image(fake(fmt='PDF'))[0],'pdf')
        self.assertEqual(image(fake(fmt='JPEG'))[0],'jpg')
    def test_birthday(self):
        d=sample(False)
        d.update(dob='2008-03-01',appointment_date='2026-03-02',id_expiration='2027-01-01',client_date='2026-02-28')
        with self.assertRaises(ValueError):validate(d,d['appointment_date'],date(2026,2,28))
        d['client_date']='2026-03-01'
        validate(d,d['appointment_date'],date(2026,3,1))

    def test_recovery(self):
        token=s.issue(str(day))
        payload=dict(token=token,data=sample(True))
        with patch.object(s,'store',side_effect=OSError),self.assertRaises(OSError):s.process('submit',payload)
        key=sha(token.encode())
        self.assertEqual(s.load(key)['state'],'saving')
        r=s.process('submit',payload)
        self.assertEqual(r,s.process('submit',payload))
        with self.assertRaises(ValueError):s.process('copy',dict(token=token,receipt='bad'))
        self.assertTrue(s.process('copy',dict(token=token,receipt=r['receipt'])).body.startswith(b'%PDF'))
        with self.assertRaises(ValueError):s.process('submit',dict(token=token,data={}))
        row=s.load(key)
        self.assertNotIn('copy',row)
        self.assertNotIn('files',row)
        with patch.object(s.time,'time',return_value=row['stored']+901), self.assertRaises(ValueError):
            s.process('copy',dict(token=token,receipt=r['receipt']))
        self.assertEqual(row['client'],'simulated')
        self.assertEqual(len(list(Path(row['location']).iterdir())),4)
        with patch.object(s,'LIVE',True),patch.object(s,'notify',side_effect=OSError) as mock:
            row['admin']='pending'
            s.deliver(key,row,'admin')
            s.deliver(key,row,'admin')
            self.assertEqual(mock.call_count,1)
        self.assertIn('check sent',row['admin'])
    def test_permissions(self):
        from storage import Drive
        drive=Drive.__new__(Drive)
        for perms in [[dict(type='anyone',role='reader')],[dict(type='user',role='owner'),dict(type='user',role='reader')]]:
            with patch.object(drive,'get',return_value=dict(ownedByMe=True,trashed=False,permissions=perms)),self.assertRaises(ValueError):
                drive.private('synthetic')
    def test_review(self):
        from admin import main
        key=sha(s.issue(str(day)).encode())
        row=s.load(key)
        row.update(state='Submitted - Pending Artist Review',minor=True)
        s.save(key,row)
        with patch('builtins.input',side_effect=['yes','yes','no','yes','yes','yes','yes',str(today),'TEST','TEST','TEST']):
            main(['review',row['ref']])
        self.assertEqual(s.load(key)['state'],'Finalized')
    def test_empty_signature(self):
        im=Image.new('RGB',(900,240),'white')
        buf=io.BytesIO()
        im.save(buf,'PNG')
        with self.assertRaises(ValueError):image('data:,'+base64.b64encode(buf.getvalue()).decode(),True)
    def test_private_download(self):
        from storage import Drive
        drive=Drive.__new__(Drive)
        drive.root='root'
        drive.headers={}
        row=dict(ids=dict(folder0='year',folder1='month',folder2='record',**{'signed.pdf':'pdf','client_id.jpg':'id'}),
                 filename='signed',pdfHash=sha(b'synthetic'))
        parents={'year':'root','month':'year','record':'month','pdf':'record'}
        with patch.object(drive,'private',side_effect=lambda k:dict(parents=[parents[k]])),patch('storage.requests.get') as get:
            get.return_value.content=b'synthetic'
            self.assertEqual(drive.signed_pdf(row),b'synthetic')
            self.assertTrue(get.call_args.args[0].endswith('/pdf'))
            get.return_value.content=b'other'
            with self.assertRaises(ValueError):drive.signed_pdf(row)
            parents['record']='moved'
            with self.assertRaises(ValueError):drive.signed_pdf(row)
            self.assertEqual(get.call_count,2)

    def test_notifications(self):
        from storage import notify
        with patch('storage.smtplib.SMTP_SSL') as smtp,patch.dict(os.environ,CONSENT_SMTP='example.org',CONSENT_SMTP_PASSWORD='dummy'):
            for role in ['admin','client']:
                notify(dict(ref='test',name='Sample',day='2030-01-01',minor=True,email='a@example.org',location='https://drive.google.com/drive/folders/PRIVATE',ids={'folder2':'PRIVATE'}),role)
                msg=smtp.return_value.__enter__.return_value.send_message.call_args.args[0]
                self.assertEqual('PRIVATE' in msg.get_content(),role=='admin')
                self.assertEqual(msg['To'],'hello@lovejoymarket.co' if role=='admin' else 'a@example.org')
                self.assertFalse(msg.is_multipart())
if __name__=='__main__':unittest.main()
