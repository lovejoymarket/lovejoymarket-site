# Isolate complex document decoders from credentials, database handles and request logs.
import resource,sys,json,base64
resource.setrlimit(resource.RLIMIT_AS,(900*1024**2,)*2)
resource.setrlimit(resource.RLIMIT_CPU,(16,16))
from forms import *
payload=json.load(sys.stdin)
data,files,sigs=validate(payload['data'],payload['day'],date.fromisoformat(payload['today']))
pdf_bytes=complete(data,sigs,payload['ref'],payload['timestamp'])
def safe(v):
    return re.sub('[^a-zA-Z0-9_-]','_',v)[:45]
name='_'.join([safe(data['last']),safe(data['first']),payload['day'],'Consent',payload['ref']])
files[name+'.pdf']=pdf_bytes
evidence=dict(reference=payload['ref'],submitted=payload['timestamp'],appointment=payload['day'],
    templateVersion='LoveJoy intake v1',templateHash=MAP['hash'],documentHash=sha(pdf_bytes),
    intent=data['intent'],guardianIntent=data.get('guardian_intent'),initialsComplete=True,
    clientSignature=True,guardianSignature='guardian_signature' in sigs,identification=list(files)[:-1],
    review='Submitted - Pending Artist Review',minorAtSubmission=data['minor_today'],
    minorAtAppointment=data['minor'],discussionFlag=data['clarify'])
files['Submission_Record.json']=json.dumps(evidence,indent=2).encode()
print(json.dumps(dict(name=data['full_name'],email=data['email'],minor=data['minor'],
    minor_today=data['minor_today'],filename=name,files={k:base64.b64encode(v).decode() for k,v in files.items()})))
