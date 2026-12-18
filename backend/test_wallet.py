import hashlib
import hmac
import json
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlencode
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend import database
from backend.main import app
from backend.services import telegram_auth


def signed(uid, name="Test"):
    fields = {"auth_date": str(int(time.time())),
              "user": json.dumps({"id": uid, "first_name": name})}
    data = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
    key = hmac.digest(b"WebAppData", b"test-token", "sha256")
    fields["hash"] = hmac.digest(key, data.encode(), "sha256").hex()
    return urlencode(fields)


class WalletTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        engine = create_engine("sqlite:///" + (Path(tmp.name)/"test.db").as_posix(),
                               connect_args={"check_same_thread": False})
        self.addCleanup(engine.dispose)
        self.enterContext(patch.object(database, "engine", engine))
        self.enterContext(patch.object(database, "SessionLocal", sessionmaker(engine)))
        self.enterContext(patch.object(telegram_auth, "BOT_TOKEN", "test-token"))
        self.client = self.enterContext(TestClient(app))

    def test_persistence(self):
        def login(uid, name="Test"):
            return self.client.post("/api/auth/telegram", json={"init_data": signed(uid, name)}).json()

        def apply(**kwargs):
            return self.client.post("/api/balance/demo", json={
                "key": str(uuid4()), "kind": "credit", "amount": 100,
                "init_data": signed(1), **kwargs})

        self.assertEqual(login(1)["demo_balance"], 0)
        self.assertEqual(apply(init_data=signed(1)+"x").status_code, 401)
        self.assertEqual(apply(amount=-10).status_code, 422)
        key = str(uuid4())
        for _ in range(2):
            self.assertEqual(apply(key=key).json()["demo_balance"], 100)
        self.assertEqual(apply(key=key,amount=1).status_code,409)
        self.assertEqual(apply(kind="round",amount=101,target=202).status_code,409)
        with patch("backend.routes.balance.secrets.randbits", return_value=0):
            self.assertEqual(apply(kind="round",amount=50,target=100).json()["demo_balance"],150)
        with patch("backend.routes.balance.secrets.randbits", return_value=2**52):
            self.assertEqual(apply(kind="round",amount=10,target=20).json()["demo_balance"],140)
        result = login(1,"New")
        self.assertEqual(result["user"]["first_name"],"New")
        self.assertEqual(result["demo_balance"],140)
        self.assertEqual([x["amount"] for x in result["history"]], [-10,100,-50,100])
        self.assertEqual(login(2)["history"],[])
        self.assertEqual(login(2)["demo_balance"],0)
