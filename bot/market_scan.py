import asyncio, csv, json, os, re, sqlite3, subprocess, time, sys, msvcrt
from decimal import Decimal
from telegram_market import root, folder, dotenv_values, TelegramClient, types, errors, GetResaleStarGiftsRequest

def key(c,m):
    return re.sub('[^a-z0-9]', '', c.lower()),m.strip().casefold()

def portals():
    sql="""select collection,model,floor_gram::text as price from shadrop_internal.portals_prices
        where source_at>now()-interval '2 hours'"""
    r=subprocess.run(['npx.cmd','--offline','supabase','db','query','--remote=reofdidwevzyzxnemwuh','--read-only',sql],
        cwd=root.parent/'SHADROP-ADMIN',capture_output=True,encoding='utf8',timeout=90,creationflags=subprocess.CREATE_NO_WINDOW)
    r.check_returncode()
    rows=json.loads(r.stdout)['rows']
    if not rows: raise ValueError('Portals empty')
    return {key(x['collection'],x['model']):Decimal(x['price']) for x in rows}

def report(db,gifts,market):
    seen={i:(t,p,s) for i,t,p,s in db.execute('select * from quotes where checked>?',(time.time()-86400,))}
    dest=folder/'comparison.csv'
    tmp=dest.with_suffix('.tmp')
    both=priced=0
    with tmp.open('w',encoding='utf-8-sig',newline='') as f:
        out=csv.writer(f,delimiter=';')
        out.writerow(['ID','Коллекция','Модель','Portals GRAM','Telegram GRAM','Telegram Stars','Минимум GRAM','С наценкой 10% GRAM','Статус'])
        for g in gifts:
            c,m=g['collection'],g['name']
            stamp,raw,stars=seen.get(g['id'],(0,None,None))
            p=market.get(key(c,m))
            t=Decimal(raw) if raw else None
            low=min(filter(None,(p,t)),default=None)
            if p and t:both+=1
            if low:priced+=1
            state='Ожидает Telegram' if not stamp else ('Оба' if t and p else 'Telegram' if t else 'Portals' if p else 'Нет цены GRAM')
            out.writerow([g['id'],c,m,p or '',t or '',stars or '',low or '',low*Decimal('1.10') if low else '',state])
    try:os.replace(tmp,dest)
    except PermissionError:pass
    print(time.strftime('%F %T'),len(gifts),len(market),len(seen),both,priced,flush=True)

async def main():
    lock=open(folder/'scan.lock','a+b')
    msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
    gifts=[g for g in json.loads((root/'webapp/catalog_export/gifts.json').read_bytes())['gifts'] if g['type']=='nft']
    db=sqlite3.connect(folder/'market.sqlite')
    db.execute('create table if not exists quotes(id text primary key,checked real,gram text,stars text)')
    env=dotenv_values(root/'.env')
    client=TelegramClient(str(folder/'telegram_market'),int(env['API_ID']),env['API_HASH'],flood_sleep_threshold=0,request_retries=0,connection_retries=1)
    market={}
    refresh=0
    try:
        await client.connect()
        if not await client.is_user_authorized(): raise SystemExit('Login required')
        while True:
            if time.time()>=refresh:
                try:
                    market=await asyncio.to_thread(portals)
                    refresh=time.time()+1800
                except Exception as e:
                    print('Portals',type(e).__name__,flush=True)
                    market={}
                    refresh=time.time()+300
                report(db,gifts,market)
            done=dict(db.execute('select id,checked from quotes'))
            batch=sorted(gifts,key=lambda g:done.get(g['id'],0))[:25]
            for g in batch:
                if done.get(g['id'],0)>time.time()-21600:
                    await asyncio.sleep(60)
                    break
                mid=int(g['id'].split('_')[-1])
                try:
                    r=await client(GetResaleStarGiftsRequest(int(g['gift_id']),'',20,sort_by_price=True,attributes=[types.StarGiftAttributeIdModel(mid)]))
                except errors.FloodWaitError as e:
                    print('FloodWait',e.seconds,flush=True)
                    await asyncio.sleep(e.seconds+5)
                    break
                except (errors.ServerError, OSError, asyncio.TimeoutError):
                    await asyncio.sleep(60)
                    break
                except errors.BadRequestError as e:
                    if 'ATTRIBUTE_INVALID' not in e.message:raise
                    r=None
                gram,stars=[],[]
                for x in r.gifts if r else []:
                    if not any(isinstance(a,types.StarGiftAttributeModel) and a.document.id==mid for a in x.attributes):continue
                    for p in x.resell_amount or []:
                        if isinstance(p,types.StarsTonAmount) and p.amount>0:gram.append(Decimal(p.amount)/10**9)
                        elif isinstance(p,types.StarsAmount) and p.amount>0:stars.append(Decimal(p.amount)+Decimal(p.nanos)/10**9)
                db.execute('insert or replace into quotes values (?,?,?,?)',(g['id'],time.time(),str(min(gram)) if gram else None,str(min(stars)) if stars else None))
                db.commit()
                await asyncio.sleep(2)
            report(db,gifts,market)
    finally:
        await client.disconnect()
        db.close()

if __name__=='__main__':asyncio.run(main())
