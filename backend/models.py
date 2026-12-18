from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    Integer,
    BigInteger,
    String,
    DateTime,
    ForeignKey,
    CheckConstraint
)

from sqlalchemy.orm import relationship

from backend.database import Base
from backend.config import START_DEMO_BALANCE


def utc_now():
    return datetime.now(timezone.utc)


# ========================================
# ПОЛЬЗОВАТЕЛИ
# ========================================

class User(Base):

    __tablename__ = "users"

    id = Column(
        Integer,
        primary_key=True
    )

    telegram_id = Column(
        BigInteger,
        unique=True,
        nullable=False,
        index=True
    )

    username = Column(
        String(255),
        nullable=True
    )

    first_name = Column(
        String(255),
        nullable=True
    )

    photo_url = Column(
        String,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    last_login = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    balance = relationship(
        "Balance",
        back_populates="user",
        uselist=False
    )

    inventory = relationship(
        "InventoryItem",
        back_populates="user"
    )

    transactions = relationship(
        "Transaction",
        back_populates="user"
    )


# ========================================
# ТЕСТОВЫЙ БАЛАНС
# ========================================

class Balance(Base):

    __tablename__ = "balances"

    __table_args__ = (
        CheckConstraint(
            "demo_balance >= 0",
            name="check_positive_demo_balance"
        ),
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        primary_key=True
    )

    demo_balance = Column(
        BigInteger,
        default=START_DEMO_BALANCE,
        nullable=False
    )

    updated_at = Column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now
    )

    user = relationship(
        "User",
        back_populates="balance"
    )


# ========================================
# ДЕМОНСТРАЦИОННЫЙ ИНВЕНТАРЬ
# ========================================

class InventoryItem(Base):

    __tablename__ = "inventory"

    id = Column(
        Integer,
        primary_key=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    gift_id = Column(
        String(255),
        nullable=False
    )

    collection = Column(
        String(255),
        nullable=True
    )

    model = Column(
        String(255),
        nullable=False
    )

    image = Column(
        String,
        nullable=True
    )

    acquired_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    user = relationship(
        "User",
        back_populates="inventory"
    )


# ========================================
# ИСТОРИЯ ТЕСТОВЫХ ОПЕРАЦИЙ
# ========================================

class Transaction(Base):

    __tablename__ = "transactions"

    id = Column(
        Integer,
        primary_key=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    type = Column(
        String(50),
        nullable=False
    )

    amount = Column(
        BigInteger,
        nullable=False
    )

    description = Column(
        String,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        default=utc_now
    )

    user = relationship(
        "User",
        back_populates="transactions"
    )

class DemoRequest(Base):
    """Deduplicate retried demo operations without changing existing tables."""
    __tablename__ = "demo_requests"
    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    key = Column(String(36), primary_key=True)
    payload = Column(String, nullable=False)
    result = Column(String, nullable=False)


class LevelProgress(Base):
    __tablename__ = "level_progress"
    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    spent = Column(Integer, nullable=False, default=0)
    claimed = Column(Integer, nullable=False, default=1)
    next_at = Column(BigInteger, nullable=False, default=0)


class DemoWalletGift(Base):
    __tablename__ = "demo_wallet_gifts"
    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    key = Column(String(36), primary_key=True)
    gift_id = Column(String(48), nullable=False)
    price = Column(Integer, nullable=False)
