"""Dedicated My Drive root. Preallocate object IDs so interrupted creates can resume."""
import os, json, secrets, httpx as requests, smtplib, ssl, hashlib
from email.message import EmailMessage
from forms import require

class Drive:
    def __init__(self):
        r=requests.post('https://oauth2.googleapis.com/token',data={
            'grant_type':'refresh_token','client_id':os.environ['CONSENT_CLIENT'],
            'client_secret':os.environ['CONSENT_SECRET'],'refresh_token':os.environ['CONSENT_REFRESH']},timeout=12)
        r.raise_for_status()
        self.headers={'Authorization':'Bearer '+r.json()['access_token']}
        self.root=os.environ['CONSENT_ROOT']
        require(self.private(self.root)['mimeType']=='application/vnd.google-apps.folder')

    def get(self,path,**params):
        r=requests.get('https://www.googleapis.com/drive/v3/'+path,headers=self.headers,params=params,timeout=15)
        r.raise_for_status()
        return r.json()

    def private(self,key):
        item=self.get('files/'+key,fields='parents,ownedByMe,trashed,permissions(role,type),mimeType')
        require(item['ownedByMe'] and not item['trashed'] and
                item['permissions']==[{'role':'owner','type':'user'}])
        return item

    def signed_pdf(self,row):
        # Only server-recorded IDs. Never accept a file selector from the client.
        parent=self.root
        for key in ('folder0','folder1','folder2',row['filename']+'.pdf'):
            file_id=row['ids'][key]
            require(self.private(file_id)['parents']==[parent])
            parent=file_id
        response=requests.get('https://www.googleapis.com/drive/v3/files/'+file_id,
                              params={'alt':'media'},headers=self.headers,timeout=20)
        response.raise_for_status()
        require(hashlib.sha256(response.content).hexdigest()==row['pdfHash'])
        return response.content

    def create(self,meta,blob=None):
        url='https://www.googleapis.com/drive/v3/files'
        if blob is None:
            r=requests.post(url,headers=self.headers,json=meta,timeout=20)
        else:
            boundary=secrets.token_hex(22)
            raw=('--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+
                 json.dumps(meta)+'\r\n--'+boundary+'\r\nContent-Type: application/octet-stream\r\n\r\n').encode()+blob+('\r\n--'+boundary+'--\r\n').encode()
            r=requests.post(url.replace('/drive/','/upload/'),params={'uploadType':'multipart'},
                headers={**self.headers,'Content-Type':'multipart/related; boundary='+boundary},data=raw,timeout=45)
        if r.status_code!=409:r.raise_for_status()
        key=meta['id']
        self.private(key)
        obj=self.get('files/'+key,fields='parents,name,sha256Checksum,mimeType')
        require(obj['parents']==meta['parents'] and obj['name']==meta['name'])
        if blob is not None:require(obj['sha256Checksum']==hashlib.sha256(blob).hexdigest())
        else:require(obj['mimeType']=='application/vnd.google-apps.folder')
        return key

    def store(self,folders,files,ids,save):
        parent=self.root
        for i,name in enumerate(folders):
            k='folder'+str(i)
            if k not in ids and i<2:
                hits=self.get('files',q=f"'{parent}' in parents and name='{name}' and trashed=false and mimeType='application/vnd.google-apps.folder'",fields='files(id)')['files']
                require(len(hits)<=1)
                if hits:
                    public_id=hits[0]['id']
                    self.private(public_id)
                    ids[k]=public_id
                    save()
                    parent=public_id
                    continue
            if k not in ids:ids[k]=self.get('files/generateIds',count=1)['ids'][0]
            save()
            parent=self.create(dict(id=ids[k],name=name,parents=[parent],mimeType='application/vnd.google-apps.folder'))
        for name,blob in files.items():
            if name not in ids:
                ids[name]=self.get('files/generateIds',count=1)['ids'][0]
                save()
            self.create(dict(id=ids[name],name=name,parents=[parent]),blob)
        return 'https://drive.google.com/drive/folders/'+parent

def notify(row,role):
    if role=='admin':
        require(row['location']=='https://drive.google.com/drive/folders/'+row['ids']['folder2'])
    admin='hello@lovejoymarket.co'
    msg=EmailMessage()
    msg['From']=admin
    msg['To']=admin if role=='admin' else row['email']
    msg['Message-ID']='<'+row['ref']+'.'+role+'@lovejoymarket.co>'
    day=row['day']
    common='Paperwork received for '+day+'. Reference '+row['ref']+'. Pending artist review.'
    if role=='admin':
        msg['Subject']='New Tattoo Consent | '+row['name']+' | '+day
        text=common+' Identification received. Guardian consent '+('received, verify in person' if row['minor'] else 'not required')+'.\n\nOpen private paperwork while signed in to the studio Google account\n'+row['location']
    else:
        msg['Subject']='Paperwork? Handled. ♡'
        text=common+' Bring your valid government-issued ID. If under 18, your parent or guardian must attend with ID. This does not confirm an appointment or medical clearance. Download your signed copy on the confirmation screen within 15 minutes or request a copy in person.'
    msg.set_content(text)
    with smtplib.SMTP_SSL(os.environ['CONSENT_SMTP'],465,context=ssl.create_default_context(),timeout=15) as smtp:
        smtp.login(admin,os.environ['CONSENT_SMTP_PASSWORD'])
        smtp.send_message(msg)
