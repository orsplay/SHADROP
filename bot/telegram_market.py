import asyncio, json, os, csv
from pathlib import Path
from decimal import Decimal
from dotenv import dotenv_values
from telethon import TelegramClient, types, errors
from telethon.tl.functions.payments import GetResaleStarGiftsRequest

root=Path(__file__).resolve().parents[1]
folder=Path(os.environ['LOCALAPPDATA'])/'SHADROP'/'market'
folder.mkdir(parents=True,exist_ok=True)

def ask_password(parent=None, retry=False):
    import tkinter as tk
    from tkinter import ttk
    dialog=tk.Toplevel(parent) if parent else tk.Tk()
    dialog.title("SHADROP — Telegram Market")
    panel=ttk.Frame(dialog,padding=20)
    panel.pack()
    ttk.Label(panel,text="Неверный пароль. Попробуйте ещё раз." if retry else "Пароль двухэтапной проверки Telegram").pack(anchor="w")
    field=ttk.Entry(panel,width=34,font=("Segoe UI",13),show="●")
    field.pack(pady=12)
    visible=tk.BooleanVar(dialog,False)
    ttk.Checkbutton(panel,text="Показать пароль",variable=visible,
        command=lambda:field.configure(show="" if visible.get() else "●")).pack(anchor="w")
    result=None
    def accept(event=None):
        nonlocal result
        if field.get():
            result=field.get()
            dialog.destroy()
    def paste(event=None):
        field.event_generate("<<Paste>>")
        return "break"
    field.bind("<Control-KeyPress>",lambda e:paste() if e.keycode==86 else None)
    ttk.Button(panel,text="Вставить",command=paste).pack(side="left",pady=(14,0))
    ttk.Button(panel,text="Войти",command=accept).pack(side="right",pady=(14,0))
    dialog.bind("<Return>",accept)
    dialog.bind("<Escape>",lambda e:dialog.destroy())
    dialog.after(100,field.focus_force)
    dialog.wait_window()
    if result is None:raise SystemExit("Вход отменён")
    return result

def make_qr(url):
    import qrcode
    code=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_Q,box_size=10,border=5)
    code.add_data(url,optimize=0)
    return code.make_image().convert("L")

async def scan(client, title="Telegram Market"):
    import tkinter as tk
    win=tk.Tk()
    win.title("SHADROP — "+title)
    tk.Label(win,text="Telegram → Настройки → Устройства → Подключить устройство",pady=12).pack()
    from PIL import ImageTk
    import time
    image=tk.Label(win,bg="white",borderwidth=0)
    image.pack()
    status=tk.Label(win,pady=10)
    status.pack()
    task=None
    try:
        for _ in range(6):
            status.config(text="Получаю новый QR…")
            win.update()
            deadline=time.monotonic()+20
            qr=await client.qr_login()
            remaining=deadline-time.monotonic()
            if remaining<5:continue
            photo=ImageTk.PhotoImage(make_qr(qr.url),master=win)
            task=asyncio.create_task(qr.wait(timeout=remaining))
            await asyncio.sleep(0)
            image.config(image=photo)
            while not task.done():
                status.config(text=f"Новый код через {max(1,int(deadline-time.monotonic()+1))} сек.")
                win.update()
                if not win.winfo_exists():raise SystemExit()
                await asyncio.sleep(.05)
            image.config(image="")
            win.update_idletasks()
            try:
                await task
                return
            except asyncio.TimeoutError:
                continue
            except errors.SessionPasswordNeededError:
                win.withdraw()
                for attempt in range(3):
                    try:
                        await client.sign_in(password=ask_password(win,attempt>0))
                        return
                    except errors.PasswordHashInvalidError:
                        continue
                raise SystemExit("Пароль не подошёл.")
        raise SystemExit("Время входа истекло. Запустите файл снова.")
    finally:
        if task and not task.done():task.cancel()
        try:win.destroy()
        except tk.TclError:pass

async def main():
    env=dotenv_values(root/'.env')
    client=TelegramClient(str(folder/'telegram_market'),int(env['API_ID']),env['API_HASH'],flood_sleep_threshold=0,request_retries=0,connection_retries=1)
    try:
        await client.connect()
        if not await client.is_user_authorized():
            if input("Enter — QR-код, 2 — номер телефона: ").strip()=="2":
                await client.start(phone=lambda:input('Номер Telegram с кодом страны (+...): '),
                    code_callback=lambda:input('Код входа из Telegram: '),
                    password=ask_password)
            else:
                await scan(client)
        gifts=json.loads((root/'webapp/catalog_export/gifts.json').read_bytes())['gifts']
        with (folder/'prices.csv').open('w',encoding='utf-8-sig',newline='') as f:
            writer=csv.writer(f,delimiter=';')
            writer.writerow(['Коллекция','Модель','Лотов','Мин. TON в выборке','Мин. звёзд в выборке','TON +10%','Звёзды +10%'])
            for name in ['Lol Pop','Chill Flame','Plush Pepe']:
                g=next(x for x in gifts if x['type']=='nft' and x['collection']==name)
                mid=int(g['id'].split('_')[-1])
                r=await client(GetResaleStarGiftsRequest(int(g['gift_id']),'',20,sort_by_price=True,attributes=[types.StarGiftAttributeIdModel(mid)]))
                ton,stars=[],[]
                for x in r.gifts:
                    if not any(isinstance(a,types.StarGiftAttributeModel) and a.document.id==mid for a in x.attributes): continue
                    for p in x.resell_amount or []:
                        if isinstance(p,types.StarsTonAmount): ton.append(Decimal(p.amount)/10**9)
                        elif isinstance(p,types.StarsAmount): stars.append(Decimal(p.amount)+Decimal(p.nanos)/10**9)
                row=[name,g['name'],r.count]+[format(min(a)*k,'f') if a else '' for k in (1,Decimal('1.10')) for a in (ton,stars)]
                writer.writerow(row)
                print(name,g['name'],'TON:',row[3] or '—','Stars:',row[4] or '—')
                await asyncio.sleep(2)
        print('Готово. Цены сохранены:',folder/'prices.csv')
    except errors.FloodWaitError as e: print('Повторите через',e.seconds,'сек.')
    except Exception as e: print('Ошибка:',type(e).__name__)
    finally: await client.disconnect()

if __name__=='__main__': asyncio.run(main())
