"""Disabled until a dedicated Telegram user and receiver key are provisioned."""
import asyncio, sqlite3
from telegram_market import TelegramClient, types, errors, scan, root, folder, dotenv_values
from telethon.tl.functions.payments import GetSavedStarGiftsRequest
from market_publish import rpc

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
            if sender:
                msg=await client.get_messages(sender,ids=item.msg_id)
                action=getattr(msg,'action',None)
                if not (isinstance(action,types.MessageActionStarGiftUnique) and action.transferred
                    and not action.refunded and not action.resale_amount and not msg.out
                    and msg.sender_id==sender and action.gift.id==gift.id):
                    sender=None
            result=await asyncio.to_thread(rpc,'shadrop_receive_nft','receiver',
                receiver_id=uid,sender_id=sender,message_id_in=item.msg_id,nft_id=gift.id,
                slug_in=gift.slug,code_in=f'nft_{gift.gift_id}_{model.document.id}',received_at=item.date.isoformat())
            if result in ('inventory','duplicate','review','skip'):
                db.execute('insert or ignore into seen values (?,?)',(gift.id,result))
                db.commit()
        offset=page.next_offset
        if not offset:break
        await asyncio.sleep(1)

async def main():
    if not (folder/'receiver.key').exists():raise SystemExit('Receiver not configured')
    uid=int((folder/'receiver.id').read_text())
    env=dotenv_values(root/'.env')
    client=TelegramClient(str(folder/'nft_receiver'),int(env['API_ID']),env['API_HASH'],flood_sleep_threshold=0)
    db=sqlite3.connect(folder/f'received-{uid}.sqlite')
    db.execute('create table if not exists seen(id integer primary key,status text)')
    try:
        await client.connect()
        if not await client.is_user_authorized():await scan(client)
        if (await client.get_me()).id!=uid:raise SystemExit('Wrong receiver account')
        while True:
            try:await receive(client,db,uid)
            except errors.FloodWaitError as e:await asyncio.sleep(e.seconds+5)
            except (OSError,asyncio.TimeoutError,errors.ServerError):await asyncio.sleep(30)
            await asyncio.sleep(15)
    finally:
        db.close()
        await client.disconnect()

if __name__=='__main__':asyncio.run(main())
