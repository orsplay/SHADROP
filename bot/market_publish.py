from pathlib import Path
import json, os, re, sqlite3, time, urllib.request, msvcrt

root=Path(__file__).resolve().parents[1]
folder=Path(os.environ['LOCALAPPDATA'])/'SHADROP'/'market'
project=(root/'webapp/js/live-project.js').read_text()
key=re.search(r"sb_publishable_[\w-]+",project)[0]
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
def rpc(name,scope,**args):
    secret=(folder/(scope+'.key')).read_text().strip()
    req=urllib.request.Request('https://reofdidwevzyzxnemwuh.supabase.co/rest/v1/rpc/'+name,
        data=json.dumps(dict(secret=secret,**args)).encode(),
        headers={'Content-Type':'application/json','apikey':key})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=20) as res:
        return json.load(res)

def upload(db,since):
    rows=db.execute('select id,checked,gram from quotes where checked>? order by checked',(max(since,time.time()-28800),)).fetchall()
    for i in range(0,len(rows),400):
        batch=rows[i:i+400]
        payload=[dict(code=k,age=max(0,int(time.time()-t)),gram=g) for k,t,g in batch]
        n=rpc('shadrop_quotes_upload','quotes',quotes=payload)
        print(time.strftime('%F %T'),n,flush=True)
        since=batch[-1][1]
    return since

if __name__=='__main__':
    lock=open(folder/'publish.lock','a+b')
    msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
    db=sqlite3.connect(folder/'market.sqlite')
    since=0
    while True:
        try:since=upload(db,since)
        except Exception as e:print(type(e).__name__,getattr(e,'code',''),flush=True)
        time.sleep(60)
