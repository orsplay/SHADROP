"""Use --setup once, then run without arguments on the receiver PC."""
import asyncio, sqlite3, secrets, sys
from telegram_market import TelegramClient, types, errors, scan, root, folder, dotenv_values
from telethon.tl.functions.payments import GetSavedStarGiftsRequest, GetResaleStarGiftsRequest
from market_publish import rpc

async def collection_floor(client,gift_id):
    page=await client(GetResaleStarGiftsRequest(gift_id,'',100,sort_by_price=True))
    return min((p.amount for g in page.gifts if g.gift_id==gift_id
                for p in g.resell_amount or [] if isinstance(p,types.StarsTonAmount) and p.amount>0),default=None)

async def receive(client,db,uid):
    offset=''
    while True:
        page=await client(GetSavedStarGiftsRequest('me',offset,100,exclude_unlimited=True))
        for item in page.gifts:
            gift=item.gift
            if not isinstance(gift,types.StarGiftUnique) or item.refunded or not item.msg_id:continue
            if db.execute('select 1 from seen where id=?',(gift.id,)).fetchone():continue
            sender=getattr(item.from_id,'user_id',None)
            model=next((x for x in gift.attributes if isinstance(x,types.StarGiftAttributeModel)),None)
            if not model or not item.date:continue
            if gift.burned or (gift.owner_id and gift.owner_id!=types.PeerUser(uid)):
                sender=None
            if sender:
                msg=await client.get_messages(None,ids=item.msg_id)
                action=getattr(msg,'action',None)
                # Incoming transfers can lack transferred even when both sender IDs agree.
                # name_hidden controls public attribution. Require explicit ownership for this path.
                if not (isinstance(action,types.MessageActionStarGiftUnique)
                    and (action.transferred or (gift.owner_id==types.PeerUser(uid)
                         and msg.peer_id==item.from_id and msg.date==item.date
                         and not action.craft and not action.assigned and not action.prepaid_upgrade))
                    and not action.refunded and not action.resale_amount and not msg.out
                    and not action.upgrade and not action.from_offer
                    and msg.sender_id==sender and msg.is_private and action.gift.id==gift.id
                    and (not action.from_id or action.from_id==item.from_id)
                    and (not action.peer or action.peer==types.PeerUser(uid))):
                    sender=None
            floor=None
            if sender:
                try:floor=await collection_floor(client,gift.gift_id)
                except errors.FloodWaitError:raise
                except errors.RPCError:pass  # SQL also checks the cached market feeds.
            result=await asyncio.to_thread(rpc,'shadrop_receive_nft','receiver',
                receiver_id=uid,sender_id=sender,telegram_nano=floor,message_id_in=item.msg_id,nft_id=gift.id,
                slug_in=gift.slug,code_in=f'nft_{gift.gift_id}_{model.document.id}',received_at=(msg.date if sender else item.date).isoformat())
            if result in ('inventory','duplicate','review','skip'):
                db.execute('insert or ignore into seen values (?,?)',(gift.id,result))
                db.commit()
        offset=page.next_offset
        if not offset:break
        await asyncio.sleep(1)

async def main():
    setup=sys.argv[1:]==['--setup']
    import msvcrt
    lock=(folder/'nft_receiver.lock').open('a+b')
    msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
    pin=folder/'receiver.id'
    key=folder/'receiver.key'
    if not setup and not (pin.exists() and key.exists()):raise SystemExit('Receiver not configured')
    env=dotenv_values(root/'.env')
    client=TelegramClient(str(folder/'nft_receiver'),int(env['API_ID']),env['API_HASH'],flood_sleep_threshold=0)
    try:
        await client.connect()
        if not await client.is_user_authorized():
            if not setup:raise SystemExit('Run --setup')
            await scan(client,'Только @shadropgift')
        me=await client.get_me()
        if not me or (me.username or '').lower()!='shadropgift' or (pin.exists() and int(pin.read_text())!=me.id):
            if setup:await client.log_out()
            raise SystemExit('Wrong receiver account')
        uid=me.id
        if setup:
            if not pin.exists():pin.write_text(str(uid))
            if not key.exists():key.write_text(secrets.token_hex(32))
            print('Receiver verified',flush=True)
            return
        db=sqlite3.connect(folder/f'received-{uid}.sqlite')
        db.execute('create table if not exists seen(id integer primary key,status text)')
        try:
            while True:
                try:
                    me=await client.get_me()
                    if not me or me.id!=uid or (me.username or '').lower()!='shadropgift':raise SystemExit('Wrong receiver')
                    await receive(client,db,uid)
                    await asyncio.to_thread(rpc,'shadrop_receiver_ping','receiver',receiver_id=uid)
                except errors.FloodWaitError as e:await asyncio.sleep(e.seconds+5)
                except (OSError,asyncio.TimeoutError,errors.ServerError):await asyncio.sleep(30)
                await asyncio.sleep(15)
        finally:db.close()
    finally:await client.disconnect()

if __name__=='__main__':asyncio.run(main())
