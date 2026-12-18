from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy.dialects.sqlite import insert

from backend.database import get_db
from backend.routes.balance import snapshot
from backend.models import User, Balance, utc_now
from backend.config import START_DEMO_BALANCE

from backend.services.telegram_auth import (
    validate_telegram_data
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Авторизация"]
)


class TelegramAuthRequest(BaseModel):
    init_data: str


@router.post("/telegram")
def telegram_auth(
    request: TelegramAuthRequest,
    db: Session = Depends(get_db)
):

    telegram_user = validate_telegram_data(
        request.init_data
    )

    telegram_id = telegram_user["id"]

    user_data = {
        "telegram_id": telegram_id,
        "username": telegram_user.get("username"),
        "first_name": telegram_user.get("first_name"),
        "photo_url": telegram_user.get("photo_url"),
        "last_login": utc_now()
    }

    statement = insert(User).values(
        **user_data
    )

    statement = statement.on_conflict_do_update(
        index_elements=["telegram_id"],
        set_={
            "username": user_data["username"],
            "first_name": user_data["first_name"],
            "photo_url": user_data["photo_url"],
            "last_login": user_data["last_login"]
        }
    )

    db.execute(statement)

    user = db.query(User).filter(
        User.telegram_id == telegram_id
    ).one()

    balance_statement = insert(Balance).values(
        user_id=user.id,
        demo_balance=START_DEMO_BALANCE
    ).on_conflict_do_nothing(
        index_elements=["user_id"]
    )

    db.execute(balance_statement)

    db.commit()


    return {
        "success": True,

        "user": {
            "id": user.id,
            "last_name": telegram_user.get("last_name"),
            "telegram_id": user.telegram_id,
            "username": user.username,
            "first_name": user.first_name,
            "photo_url": user.photo_url
        },

        **snapshot(db, user.id)
    }