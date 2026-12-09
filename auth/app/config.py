"""Cau hinh dich vu xac thuc trung tam (doc tu bien moi truong)."""
import os

# SHARED_DATABASE_URL: Postgres dung chung (env group cua Render); Hub Auth chi dung SCHEMA rieng `hub_auth`.
DATABASE_URL = os.getenv("DATABASE_URL") or os.getenv("SHARED_DATABASE_URL") or "sqlite:///./auth_dev.db"
DB_SCHEMA = os.getenv("AUTH_DB_SCHEMA", "hub_auth")
ISSUER = os.getenv("AUTH_ISSUER", "https://psix-hub-auth.onrender.com")
TOKEN_TTL_SECONDS = int(os.getenv("TOKEN_TTL_SECONDS", str(12 * 3600)))
# Cac origin duoc phep goi API tu trinh duyet (portal + cac ung dung), phan cach bang dau phay
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
PORTAL_URL = os.getenv("HUB_PORTAL_URL", "https://psix-hub-portal.onrender.com").rstrip("/")
# Cac ung dung duoc phep nhan token qua ?return=... (ten, URL); co the ghi de bang bien moi truong APPS_JSON
import json as _json
APPS = _json.loads(os.getenv("APPS_JSON", "null") or "null") or [
    {"id": "da1", "name": "DA1 · Phân loại hoa Iris", "url": "https://iris-svm-fastapi-uvo0.onrender.com"},
    {"id": "da2", "name": "DA2 · Chẩn đoán ung thư vú", "url": "https://breast-cancer-svm-api-f2qq.onrender.com"},
    {"id": "da3", "name": "DA3 · Dự báo chất lượng không khí", "url": "https://air-quality-forecast-platform-uus0.onrender.com"},
    {"id": "da4", "name": "DA4 · MovieMatch gợi ý phim", "url": "https://moviematch-api-fqmq.onrender.com"},
]
EXTRA_RETURN_ORIGINS = [o.strip() for o in os.getenv("EXTRA_RETURN_ORIGINS", "").split(",") if o.strip()]
LOGIN_MAX_FAILURES = int(os.getenv("LOGIN_MAX_FAILURES", "5"))
LOGIN_WINDOW_SECONDS = int(os.getenv("LOGIN_WINDOW_SECONDS", "300"))


def sqlalchemy_url() -> str:
    url = DATABASE_URL
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url
