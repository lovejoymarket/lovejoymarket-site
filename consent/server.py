"""Single-worker, dedicated HTTPS origin. No public listing, search or administrative routes."""
import re,hmac,os,sys,json,sqlite3,secrets,base64,subprocess,threading,time,calendar
from datetime import date,datetime,timezone
from pathlib import Path
from cryptography.fernet import Fernet
from fastapi import FastAPI,Request,HTTPException
from fastapi.responses import Response,FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from forms import ROOT,ZONE,sha,require
from storage import Drive,notify

os.umask(0o077)
HOME=Path(os.environ['CONSENT_PRIVATE']).resolve()
require(HOME.is_absolute() and ROOT.parent not in [HOME,*HOME.parents])
HOME.mkdir(mode=0o700,parents=True,exist_ok=True)
require(not HOME.stat().st_mode & 0o077)
cipher=Fernet(os.environ['CONSENT_KEY'].encode())
db=sqlite3.connect(HOME/'index.sqlite',check_same_thread=False,timeout=20)
db.execute('create table if not exists records (key text primary key, value blob)')
db.commit()
lock=threading.Lock()
TEST=os.getenv('CONSENT_MODE')=='synthetic'
LIVE=os.getenv('CONSENT_MODE')=='approved-live'
ORIGIN=os.environ['CONSENT_ORIGIN']
PARENT=os.environ['CONSENT_PARENT']
if LIVE:require(ORIGIN.startswith('https://') and PARENT=='https://lovejoymarket.co' and ORIGIN!=PARENT)
def save(key,row):
    with db:
        db.execute('insert or replace into records values(?,?)',(key,cipher.encrypt(json.dumps(row).encode())))

def load(key):
    result=db.execute('select value from records where key=?',(key,)).fetchone()
    require(result)
    return json.loads(cipher.decrypt(result[0]))

def issue(day,email=None):
    if LIVE:require(email and re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email))
    require(date.fromisoformat(day)>=datetime.now(ZONE).date())
    token=secrets.token_urlsafe(32)
    save(sha(token.encode()),dict(invitee=sha(email.strip().lower().encode()) if email else None,day=day,ref=secrets.token_hex(10),expires=time.time()+172800,
                                mode=os.getenv('CONSENT_MODE'),state='invited'))
    return token

def store(key,row):
    files={k:base64.b64decode(v) for k,v in row['files'].items()}
    dateobj=date.fromisoformat(row['day'])
    folders=[str(dateobj.year),calendar.month_name[dateobj.month],row['filename'].replace('_Consent_','_')]
    if TEST:
        path=HOME.joinpath(*folders)
        path.mkdir(parents=True,exist_ok=True)
        for name,blob in files.items():
            dest=path/name
            if dest.exists():require(dest.read_bytes()==blob)
            else:dest.write_bytes(blob)
        row['location']=str(path)
    else:
        require(LIVE)
        row['location']=Drive().store(folders,files,row['ids'],lambda:save(key,row))
    row.update(state='Submitted - Pending Artist Review',stored=time.time(),admin='pending',client='pending',
               pdfHash=sha(files[row['filename']+'.pdf']),identification=True)
    del row['files']
    save(key,row)

def deliver(key,row,role):
    if row[role]!='pending':return
    row[role]='check sent before retry'
    save(key,row)
    try:
        if LIVE:notify(row,role)
        else:require(TEST)
    except Exception:return
    row[role]='simulated' if TEST else 'accepted'
    save(key,row)

def process(action,body):
    with lock:
        token=body['token']
        require(isinstance(token,str) and len(token)==43)
        key=sha(token.encode())
        row=load(key)
        require(row['mode']==os.getenv('CONSENT_MODE') and time.time()<(max(row['expires'],row.get('stored',0)+900) if action=='copy' else row['expires']))
        today=datetime.now(ZONE).date().isoformat()
        if action=='start':
            require(row['state']=='invited')
            return dict(day=row['day'],today=today,test=TEST,minorAllowed=TEST or os.getenv('CONSENT_MINORS')=='approved')
        if action=='copy':
            require(time.time()<row['stored']+900 and secrets.compare_digest(body['receipt'],row['receipt']))
            if TEST:
                content=(Path(row['location'])/(row['filename']+'.pdf')).read_bytes()
                require(sha(content)==row['pdfHash'])
            else:
                require(LIVE)
                content=Drive().signed_pdf(row)
            return Response(content,media_type='application/pdf',
                            headers={'Content-Disposition':'attachment; filename="'+row['filename']+'.pdf"'})
        require(action=='submit')
        proof=sha(json.dumps(body['data'],sort_keys=True).encode())
        if row['state']=='invited':
            if row.get('invitee'):
                require(hmac.compare_digest(row['invitee'],sha(body['data']['email'].strip().lower().encode())))
            timestamp=datetime.now(timezone.utc).isoformat()
            proc=subprocess.run([sys.executable,str(ROOT/'worker.py')],input=json.dumps(dict(
                data=body['data'],day=row['day'],today=today,ref=row['ref'],timestamp=timestamp)).encode(),
                stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env={'LANG':'C.UTF-8'},timeout=22,cwd=ROOT)
            if proc.returncode:raise HTTPException(422,'Check your form, signatures and ID files.')
            result=json.loads(proc.stdout)
            if not TEST and result['minor_today'] and os.getenv('CONSENT_MINORS')!='approved':
                raise HTTPException(403,'Please arrange in-person guardian review with Jessie.')
            row.update(result,state='saving',ids={},timestamp=timestamp,proof=proof,receipt=secrets.token_urlsafe(32))
            save(key,row)
        require(row['proof']==proof)
        if row['state']=='saving':store(key,row)
        for role in ['admin','client']:deliver(key,row,role)
        return dict(ok=True,ref=row['ref'],receipt=row['receipt'],test=TEST,minor=row['minor'])

buffers=threading.BoundedSemaphore(3)
app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
@app.middleware('http')
async def guard(request,call_next):
    if request.method=='GET' and not (TEST or LIVE):
        return Response(status_code=404)
    limited=request.method=='POST'
    if limited and not buffers.acquire(False):return Response(status_code=429)
    try:response=await call_next(request)
    finally:
        if limited:buffers.release()
    response.headers.update({'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
        'X-Content-Type-Options':'nosniff','Permissions-Policy':'microphone=(), geolocation=()',
        'Content-Security-Policy':"default-src 'self'; img-src 'self' blob: data:; frame-src blob:; object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors "+PARENT})
    return response

@app.post('/api/{action}')
async def handle(action:str,request:Request):
    if action not in ('start','submit','copy') or not(TEST or LIVE) or request.headers.get('origin')!=ORIGIN or request.headers.get('content-type')!='application/json':
        raise HTTPException(403)
    # A random 256-bit appointment capability is required even on the same origin.
    # Also bound uploads at the reverse proxy before they reach this worker.
    buf=bytearray()
    async for chunk in request.stream():
        buf.extend(chunk)
        if len(buf)>(15000000 if action=='submit' else 1024):raise HTTPException(413)
    try:return await run_in_threadpool(process,action,json.loads(buf))
    except HTTPException:raise
    except (ValueError,KeyError,TypeError,AttributeError):raise HTTPException(400,'Invalid or expired request.')
    except Exception:raise HTTPException(503,'Please retry or contact Jessie.')

@app.get('/unique-bold.ttf')
def font():return FileResponse(ROOT.parent/'unique-bold.ttf')
app.mount('/',StaticFiles(directory=ROOT/'ui',html=True))
