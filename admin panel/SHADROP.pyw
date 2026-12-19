import sqlite3
import threading
import tkinter as tk
from tkinter import messagebox
import webbrowser
import uvicorn
from fastapi import FastAPI
from panel import accounts, add, router

root = tk.Tk()
root.title("SHADROP · Admin")
root.resizable(False, False)
root.configure(bg="#141925", padx=28, pady=24)
url = "http://127.0.0.1:8765/admin"


def label(text, size=11):
    tk.Label(root, text=text, font=("Segoe UI",size), fg="#edf2ff",
             bg="#141925").pack(anchor="w", pady=5)


def button(text, action):
    tk.Button(root, text=text, command=action, bg="#405ee1", fg="white",
              font=("Segoe UI",11), relief="flat", pady=7).pack(fill="x",pady=10)


def launch():
    root.unbind("<Return>")
    for widget in root.winfo_children():
        widget.destroy()
    label("SHADROP   /   Admin", 17)
    label("Панель работает на этом компьютере.\nЗакрытие окна остановит сервер.")
    app = FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
    app.include_router(router)
    config = uvicorn.Config(app,host="127.0.0.1",port=8765,proxy_headers=False,
                            log_config=None,access_log=False)
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run,daemon=True)
    thread.start()

    def ready():
        if server.started:
            button("Открыть панель",lambda: webbrowser.open(url))
            button("Остановить и закрыть",root.destroy)
            webbrowser.open(url)
        elif thread.is_alive():
            root.after(100,ready)
        else:
            messagebox.showerror("SHADROP","Не удалось запустить сервер. Проверьте, не открыта ли уже панель.")
            root.destroy()
    ready()


def save(event=None):
    if fields[1].get()!=fields[2].get():
        return messagebox.showerror("SHADROP","Пароли не совпадают")
    try:
        add(fields[0].get(),fields[1].get(),True)
    except ValueError as exc:
        return messagebox.showerror("SHADROP",str(exc))
    except sqlite3.IntegrityError:
        return messagebox.showerror("SHADROP","Владелец уже создан. Откройте панель заново.")
    except sqlite3.Error:
        return messagebox.showerror("SHADROP","Не удалось сохранить аккаунт")
    launch()


with accounts() as db:
    exists = db.execute("SELECT 1 FROM staff WHERE owner=1").fetchone()
if exists:
    launch()
else:
    label("SHADROP   /   Первый вход",17)
    label("Создайте аккаунт владельца")
    fields=[]
    for title in ("Электронная почта","Пароль (15–128 символов)","Повторите пароль"):
        label(title)
        entry=tk.Entry(root,width=36,font=("Segoe UI",12),show="●" if fields else "",
                       bg="#242e43",fg="white",insertbackground="white",relief="flat")
        entry.pack(ipady=6)
        fields.append(entry)
    fields[0].focus_set()
    button("Создать аккаунт владельца",save)
    root.bind("<Return>",save)
root.mainloop()
