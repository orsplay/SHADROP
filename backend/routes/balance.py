"""Test stars only. Client-supplied gift valuations have no cash value."""
import json
import secrets
import time
from backend.models import LevelProgress, DemoWalletGift
from datetime import timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Balance, DemoRequest, Transaction, User
from backend.services.telegram_auth import validate_telegram_data

router = APIRouter(prefix="/api/balance", tags=["Тестовые звёзды"])
MAX = 2**53 - 1


WALLET_GIFTS = {
    "base_5170145012310081615": 15,
    "base_5170233102089322756": 15,
    "base_5170250947678437525": 25,
    "base_5168103777563050263": 25,
    "base_5170144170496491616": 50,
    "base_5170314324215857265": 50,
    "base_5170564780938756245": 50,
    "base_5168043875654172773": 100,
    "base_5170690322832818290": 100,
    "base_5170521118301225164": 100,
    "base_6028601630662853006": 50
}

DAILY = ((1, 25), (3, 40), (7, 60), (10, 80), (20, 100),
         (35, 150), (50, 200), (75, 300), (100, 500))


def threshold(level):
    k = level - 1
    return 100 * k * k + 19900 * k * (k - 1) // 9702


def snapshot(db, user_id):
    progress = db.get(LevelProgress, user_id) or LevelProgress(spent=0, claimed=1, next_at=0)
    rows = db.scalars(select(Transaction).where(Transaction.user_id == user_id)
                      .order_by(Transaction.id.desc()).limit(100))
    return {
        "wallet_gifts": [{"key": g.key, "id": g.gift_id} for g in db.scalars(
            select(DemoWalletGift).where(DemoWalletGift.user_id == user_id))],
        "levels": {"nextAt": progress.next_at, "now": int(time.time()*1000)},
        "demo_balance": db.get(Balance, user_id).demo_balance,
        "history": [{"amount": r.amount, "type": r.type,
                     "date": r.created_at.replace(tzinfo=timezone.utc).isoformat()}
                    for r in rows],
    }


class Operation(BaseModel):
    init_data: str = Field(max_length=16384)
    key: UUID
    kind: Literal["credit", "sale", "round", "level_reward", "gram_in", "gram_out", "stars_out", "gift_out"]
    gift_id: str | None = Field(default=None, max_length=48)
    gift_key: UUID | None = None
    amount: int = Field(strict=True, gt=0, le=MAX)
    target: int | None = Field(default=None, strict=True, gt=0, le=MAX)
    source: Literal["balance", "gift"] = "balance"
    stars: bool = False
    demo_turnover: int = Field(default=0, strict=True, ge=0, le=threshold(999))


@router.post("/demo")
def apply_operation(op: Operation, db: Session = Depends(get_db)):
    telegram = validate_telegram_data(op.init_data)
    uid = db.scalar(select(User.id).where(User.telegram_id == telegram["id"]))
    if uid is None:
        raise HTTPException(401, "Войдите через Telegram")
    key = str(op.key)
    payload = op.model_dump_json(exclude={"init_data", "key"}, exclude_none=False)
    if not op.gift_key and not op.gift_id:
        payload = op.model_dump_json(exclude={"init_data", "key", "gift_id", "gift_key"})
    # Reserve the key before reading the balance. SQLite serializes writers.
    reserved = db.execute(insert(DemoRequest).values(
        user_id=uid, key=key, payload=payload, result="{}"
    ).on_conflict_do_nothing())
    request = db.get(DemoRequest, (uid, key))
    if not reserved.rowcount:
        if request.payload != payload:
            raise HTTPException(409, "Повторный ключ операции")
        return {**snapshot(db, uid), **json.loads(request.result)}

    wallet = db.get(Balance, uid)
    result = {}

    def record(kind, delta):
        total = wallet.demo_balance + delta
        if total < 0:
            raise HTTPException(409, "Недостаточно тестовых звёзд")
        if total > MAX:
            raise HTTPException(409, "Превышен лимит тестового баланса")
        wallet.demo_balance = total
        db.add(Transaction(user_id=uid, type=kind, amount=delta))

    if op.kind == "level_reward":
        progress = db.get(LevelProgress, uid)
        if progress is None:
            progress = LevelProgress(user_id=uid, spent=0, claimed=1, next_at=0)
            db.add(progress)
        # Test mode: turnover exists only in the open mini app.
        now = int(time.time()*1000)
        reward = next(value for rank, value in reversed(DAILY)
                      if op.demo_turnover >= threshold(rank))
        if op.amount != reward:
            raise HTTPException(409, "Эта награда пока недоступна")
        if now < progress.next_at:
            raise HTTPException(409, "Подожди до окончания таймера")
        progress.next_at = now + 86400000
        record("level_reward", reward)

    if op.kind == "round":
        if not op.target or op.target <= op.amount:
            raise HTTPException(422, "Выберите цель дороже ставки")
        if op.source == "balance":
            record("stake", -op.amount)
        position = secrets.randbits(53) / 2**53
        won = min(position, 1 - position) < 0.49 * op.amount / op.target
        result = {"position": position, "won": won}
        if won and (op.source == "balance" or op.stars):
            record("win", op.target)
    elif op.kind == "gift_out":
        if WALLET_GIFTS.get(op.gift_id) != op.amount:
            raise HTTPException(409, "Стоимость подарка изменилась")
        record("gift_out", -op.amount)
        db.add(DemoWalletGift(user_id=uid, key=key, gift_id=op.gift_id, price=op.amount))
    elif op.kind in ("gram_out", "stars_out"):
        record(op.kind, -op.amount)
    elif op.kind == "sale" and op.gift_key:
        gift = db.get(DemoWalletGift, (uid, str(op.gift_key)))
        if not gift or gift.price != op.amount:
            raise HTTPException(409, "Подарок уже обменян или недоступен")
        db.delete(gift)
        record("sale", op.amount)
    elif op.kind in ("sale", "credit", "gram_in"):
        record(op.kind, op.amount)
    request.result = json.dumps(result)
    db.flush()
    response = {**snapshot(db, uid), **result}
    db.commit()
    return response
