import hashlib
import hmac
import json
import time

from urllib.parse import parse_qsl

from fastapi import HTTPException

from backend.config import BOT_TOKEN


AUTH_MAX_AGE = 3600


def validate_telegram_data(init_data: str):

    if not BOT_TOKEN:
        raise HTTPException(
            status_code=500,
            detail="BOT_TOKEN не настроен"
        )

    if not init_data:
        raise HTTPException(
            status_code=401,
            detail="Данные Telegram отсутствуют"
        )

    try:
        pairs = parse_qsl(
            init_data,
            keep_blank_values=True,
            strict_parsing=True
        )

        data = dict(pairs)

        if len(pairs) != len(data):
            raise ValueError("Duplicate fields")

    except ValueError:
        raise HTTPException(
            status_code=401,
            detail="Некорректные данные Telegram"
        )

    received_hash = data.pop("hash", None)

    if not received_hash or not received_hash.isascii():
        raise HTTPException(
            status_code=401,
            detail="Hash отсутствует"
        )

    data_check_string = "\n".join(
        f"{key}={value}"
        for key, value in sorted(data.items())
    )

    secret_key = hmac.new(
        b"WebAppData",
        BOT_TOKEN.encode(),
        hashlib.sha256
    ).digest()

    calculated_hash = hmac.new(
        secret_key,
        data_check_string.encode(),
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(
        calculated_hash,
        received_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Подпись Telegram недействительна"
        )

    try:
        auth_date = int(data["auth_date"])

    except (KeyError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Некорректная дата авторизации"
        )

    age = time.time() - auth_date

    if age > AUTH_MAX_AGE or age < -30:
        raise HTTPException(
            status_code=401,
            detail="Данные авторизации устарели"
        )

    try:
        user = json.loads(data["user"])

        if not isinstance(user, dict):
            raise ValueError()

        if type(user.get("id")) is not int:
            raise ValueError()

        if not 0 < user["id"] < 2**63:
            raise ValueError()

    except (KeyError, ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Некорректные данные пользователя"
        )

    return user