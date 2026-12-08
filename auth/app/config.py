"""Cau hinh dich vu xac thuc trung tam (doc tu bien moi truong)."""
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./auth_dev.db")
ISSUER = os.getenv("AUTH_ISSUER", "https://hoa-hub-auth.onrender.com")
TOKEN_TTL_SECONDS = int(os.getenv("TOKEN_TTL_SECONDS", str(12 * 3600)))
# Cac origin duoc phep goi API tu trinh duyet (portal + cac ung dung), phan cach bang dau phay
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
LOGIN_MAX_FAILURES = int(os.getenv("LOGIN_MAX_FAILURES", "5"))
LOGIN_WINDOW_SECONDS = int(os.getenv("LOGIN_WINDOW_SECONDS", "300"))


def sqlalchemy_url() -> str:
    url = DATABASE_URL
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url
