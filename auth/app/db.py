"""Bang cua mo-dun xac thuc: users, signing_keys, login_events. DB doc lap voi cac du an."""
from sqlalchemy import (Column, DateTime, Integer, MetaData, String, Table, Text, create_engine, func, select)

from . import config

IS_SQLITE = config.sqlalchemy_url().startswith("sqlite")
if IS_SQLITE:
    engine = create_engine(config.sqlalchemy_url())
else:
    # Mo-dun auth chi thay schema cua minh (search_path), tach biet voi bang cua cac du an khac tren cung Postgres.
    with create_engine(config.sqlalchemy_url()).begin() as _c:
        _c.exec_driver_sql(f'CREATE SCHEMA IF NOT EXISTS "{config.DB_SCHEMA}"')
    engine = create_engine(config.sqlalchemy_url(), pool_size=2, max_overflow=1, pool_pre_ping=True,
                           connect_args={"options": f"-c search_path={config.DB_SCHEMA}"})
metadata = MetaData()

users = Table(
    "users", metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("username", String(32), nullable=False),
    Column("display_name", String(80), nullable=False, server_default=""),
    Column("password_hash", Text, nullable=False),
    Column("role", String(16), nullable=False, server_default="user"),
    Column("created_at", DateTime(timezone=True), server_default=func.now(), nullable=False),
)
signing_keys = Table(
    "signing_keys", metadata,
    Column("kid", String(32), primary_key=True),
    Column("private_pem", Text, nullable=False),
    Column("public_jwk", Text, nullable=False),
    Column("created_at", DateTime(timezone=True), server_default=func.now(), nullable=False),
)
login_events = Table(
    "login_events", metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("username", String(32), nullable=False),
    Column("ok", Integer, nullable=False),
    Column("ip", String(64), nullable=False, server_default=""),
    Column("at", DateTime(timezone=True), server_default=func.now(), nullable=False),
)


sessions = Table(
    "sessions", metadata,
    Column("sid", String(32), primary_key=True),
    Column("user_id", Integer, nullable=False),
    Column("created_at", DateTime(timezone=True), server_default=func.now(), nullable=False),
    Column("revoked_at", DateTime(timezone=True), nullable=True),
)


def init_db() -> None:
    metadata.create_all(engine)
    with engine.begin() as c:  # chi muc khong phan biet hoa thuong, tao 1 lan
        c.exec_driver_sql("CREATE UNIQUE INDEX IF NOT EXISTS ux_users_username_lower ON users (lower(username))")


def count_users() -> int:
    with engine.connect() as c:
        return c.execute(select(func.count()).select_from(users)).scalar_one()
