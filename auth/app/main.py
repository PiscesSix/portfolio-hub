"""Dich vu xac thuc trung tam (IdP) cho DA1-DA4: dang ky, dang nhap, JWT RS256, JWKS."""
import secrets
import time
from pathlib import Path
from urllib.parse import urlparse
from collections import defaultdict, deque
from contextlib import asynccontextmanager

import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError

from . import config, security
from .db import count_users, engine, init_db, login_events, sessions, users
from .keys import active_key, jwks


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    active_key()
    yield


def _origin(u: str) -> str:
    p = urlparse(u)
    return f"{p.scheme}://{p.netloc}"


app = FastAPI(title="Hub Auth", version="1.0.0", lifespan=lifespan,
              description="Xac thuc tap trung: mot tai khoan cho DA1-DA4. Token RS256, khoa cong khai tai /.well-known/jwks.json.")
app.add_middleware(CORSMiddleware, allow_origins=(config.CORS_ORIGINS if "*" in config.CORS_ORIGINS else sorted({*config.CORS_ORIGINS, *(_origin(a["url"]) for a in config.APPS), *config.EXTRA_RETURN_ORIGINS})), allow_methods=["GET", "POST"],
                   allow_headers=["Authorization", "Content-Type"], allow_credentials=False)
bearer = HTTPBearer(auto_error=False)
_fail: dict[str, deque] = defaultdict(deque)


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=72)
    display_name: str = Field(default="", max_length=80)


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=72)


def _public(u) -> dict:
    return {"id": u["id"], "username": u["username"], "display_name": u["display_name"] or u["username"], "role": u["role"]}


def _issue(u) -> dict:
    sid = secrets.token_hex(16)
    with engine.begin() as c:
        c.execute(sessions.insert().values(sid=sid, user_id=u["id"]))
    token, ttl = security.create_token(dict(u), sid)
    return {"access_token": token, "token_type": "bearer", "expires_in": ttl, "user": _public(u)}


def _client_ip(req: Request) -> str:
    return (req.headers.get("x-forwarded-for") or (req.client.host if req.client else "")).split(",")[0].strip()


@app.get("/health", tags=["he thong"])
def health():
    try:
        n = count_users()
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(503, f"DB loi: {exc.__class__.__name__}") from None
    return {"status": "ok", "service": "hub-auth", "users": n, "kid": active_key()["kid"]}


@app.get("/.well-known/jwks.json", tags=["xac thuc"])
def jwks_endpoint():
    """Khoa cong khai de moi du an tu xac minh chu ky token."""
    return jwks()


@app.post("/register", status_code=201, tags=["xac thuc"])
def register(body: Credentials):
    with engine.begin() as c:
        try:
            res = c.execute(users.insert().values(username=body.username, display_name=body.display_name.strip(),
                                                  password_hash=security.hash_password(body.password)).returning(users))
        except IntegrityError:
            raise HTTPException(409, "Ten dang nhap da ton tai") from None
        row = res.mappings().one()
    return _issue(row)


@app.post("/login", tags=["xac thuc"])
def login(body: Login, req: Request):
    key = f"{_client_ip(req)}|{body.username.lower()}"
    now = time.time()
    q = _fail[key]
    while q and now - q[0] > config.LOGIN_WINDOW_SECONDS:
        q.popleft()
    if len(q) >= config.LOGIN_MAX_FAILURES:
        raise HTTPException(429, "Dang nhap sai qua nhieu lan, thu lai sau it phut")
    with engine.begin() as c:
        row = c.execute(select(users).where(func.lower(users.c.username) == body.username.lower())).mappings().first()
        ok = row is not None and security.verify_password(body.password, row["password_hash"])
        c.execute(login_events.insert().values(username=body.username[:32], ok=int(ok), ip=_client_ip(req)[:64]))
    if not ok:
        q.append(now)
        raise HTTPException(401, "Sai ten dang nhap hoac mat khau")
    q.clear()
    return _issue(row)


def current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    if cred is None:
        raise HTTPException(401, "Can dang nhap", headers={"WWW-Authenticate": "Bearer"})
    try:
        p = security.decode_token(cred.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Phien dang nhap het han") from None
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Token khong hop le") from None
    return p


@app.get("/me", tags=["xac thuc"])
def me(p: dict = Depends(current_user)):
    return {"id": int(p["sub"]), "username": p["username"], "display_name": p.get("name"), "role": p.get("role"),
            "expires_at": p["exp"]}


def _session_active(p: dict) -> bool:
    sid = p.get("sid")
    if not sid:          # token cap truoc khi co phien: coi nhu con hieu luc toi khi het han
        return True
    with engine.connect() as c:
        row = c.execute(select(sessions.c.revoked_at).where(sessions.c.sid == sid)).first()
    return row is not None and row[0] is None


@app.get("/session", tags=["xac thuc"])
def session(p: dict = Depends(current_user)):
    """Cac DA/hub-switcher hoi: phien nay con hieu luc khong? 401 neu da dang xuat o noi khac."""
    if not _session_active(p):
        raise HTTPException(401, "Phien da dang xuat")
    return {"active": True, "expires_at": p["exp"]}


@app.post("/logout", tags=["xac thuc"])
def logout(p: dict = Depends(current_user)):
    """Thu hoi phien: moi noi hoi /session (thanh chuyen DA) se thay phien da het."""
    if p.get("sid"):
        with engine.begin() as c:
            c.execute(update(sessions).where(sessions.c.sid == p["sid"], sessions.c.revoked_at.is_(None))
                      .values(revoked_at=func.now()))
    return {"ok": True}


# ---- Giao dien dang nhap / tai khoan cua chinh dich vu nay (SSO doc lap voi portal) ----
STATIC = Path(__file__).resolve().parent.parent / "static"
app.mount("/assets", StaticFiles(directory=STATIC), name="assets")


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    return FileResponse(STATIC / "favicon.ico", media_type="image/x-icon")


@app.get("/config.json", include_in_schema=False)
def ui_config():
    origins = sorted({_origin(config.PORTAL_URL), *(_origin(a["url"]) for a in config.APPS), *config.EXTRA_RETURN_ORIGINS})
    return {"portal_url": config.PORTAL_URL, "apps": config.APPS, "allowed_return_origins": origins}


@app.get("/", include_in_schema=False)
@app.get("/dang-nhap", include_in_schema=False)
def ui():
    return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache"})
