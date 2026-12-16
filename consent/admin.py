"""Owner-only terminal on a private host. Never mount under the web root."""
from server import *

def main(args):
    command,*rest=args
    if command=='invite':
        print(issue(rest[0],input('Confirmed appointment email ') if LIVE else None))
        return
    for key, in db.execute('select key from records').fetchall():
        row=load(key)
        require(row['mode']==os.getenv('CONSENT_MODE'))
        if command=='purge-copies':
            if 'copy' in row and time.time()>=row['stored']+900:
                del row['copy']
                save(key,row)
            continue
        if command=='list':
            if 'timestamp' in row:row['local']=datetime.fromisoformat(row['timestamp']).astimezone(ZONE).isoformat()
            print(json.dumps({k:v for k,v in row.items() if k not in ['files','copy','proof','ids','receipt','email','invitee','reviews']}))
            continue
        if row['ref']!=rest[0]:continue
        if command=='revoke':
            require(row['state']=='invited')
            row['expires']=0
            row['state']='revoked'
            save(key,row)
            return
        if command=='resume' and row['state']=='saving':store(key,row)
        if command=='retry-confirmed-unsent':
            role=rest[1]
            require(role in ['admin','client'] and row[role]=='check sent before retry')
            row[role]='pending'
        if command in ['resume','retry-confirmed-unsent']:
            for role in ['admin','client']:deliver(key,row,role)
        elif command=='review':
            require(row['state']=='Submitted - Pending Artist Review')
            fields=['Consent reviewed','Client ID verified in person','Discussion needed','Artist approval']
            if row['minor']:fields+=['Guardian ID verified','Guardian authority verified','Guardian present']
            review={k:input(k+' (yes/no) ') for k in fields}
            require(all(v in ['yes','no'] for v in review.values()))
            for k in ['Service date','Design','Placement','Artist']:review[k]=input(k+' ').strip()
            if all(review[k]==('no' if k=='Discussion needed' else 'yes') for k in fields):
                require(all(review.values()) and date.fromisoformat(review['Service date'])<=datetime.now(ZONE).date())
                row['state']='Finalized'
            review.update(timestamp=datetime.now(timezone.utc).isoformat(),reference=row['ref'])
            row.setdefault('reviews',[]).append(review)
            save(key,row)
        else:raise ValueError('Unsupported operation')
        return
    require(command in ['list','purge-copies'])
if __name__=='__main__':main(sys.argv[1:])
