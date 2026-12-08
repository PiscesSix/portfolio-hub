"""Portal trung tam: gioi thieu, danh muc 4 du an, trang thai suc khoe, dang nhap (qua Hub Auth)."""
import asyncio
import json
import os
import time
from pathlib import Path
from urllib.parse import urlparse

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

BASE = Path(__file__).resolve().parent.parent
REGISTRY = json.loads((BASE / "projects.json").read_text(encoding="utf-8"))
AUTH_URL = os.getenv("HUB_AUTH_URL", "https://psix-hub-auth.onrender.com").rstrip("/")
# URL cac du an co the ghi de bang bien moi truong, vd PROJECT_URL_DA4=https://...
for p in REGISTRY["projects"]:
    u = os.getenv(f"PROJECT_URL_{p['id'].upper()}")
    if u:
        p["app_url"] = u.rstrip("/")
        p["api_docs"] = p["app_url"] + "/docs"
        p["health_url"] = p["app_url"] + "/health"
STATUS_TTL = 25
_cache: dict = {"at": 0.0, "data": None}
_lock = asyncio.Lock()

app = FastAPI(title="Portfolio Hub", version="1.0.0", docs_url="/api/docs", openapi_url="/api/openapi.json")


class NoCacheStatic(StaticFiles):
    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        r.headers["Cache-Control"] = "no-cache"
        return r


@app.get("/health")
def health():
    return {"status": "ok", "service": "hub-portal"}


@app.get("/api/config")
def config():
    origins = [f"{urlparse(p['app_url']).scheme}://{urlparse(p['app_url']).netloc}" for p in REGISTRY["projects"] if p["app_url"]]
    return {"auth_url": AUTH_URL, "allowed_return_origins": origins}


@app.get("/api/projects")
def projects():
    return REGISTRY


async def _probe(client: httpx.AsyncClient, p: dict) -> dict:
    if not p["health_url"]:
        return {"id": p["id"], "state": "unconfigured", "latency_ms": None}
    t = time.perf_counter()
    try:
        r = await client.get(p["health_url"])
        ms = int((time.perf_counter() - t) * 1000)
        state = "up" if r.status_code == 200 else "degraded"
        return {"id": p["id"], "state": state, "latency_ms": ms, "http": r.status_code}
    except httpx.TimeoutException:
        return {"id": p["id"], "state": "waking", "latency_ms": None}  # goi Render free dang khoi dong lai
    except httpx.HTTPError:
        return {"id": p["id"], "state": "down", "latency_ms": None}


@app.get("/api/status")
async def status(wake: bool = False):
    """Kiem tra song cac API cung luc; ket qua cache 25 giay de khong tao tai cho cac du an."""
    now = time.time()
    async with _lock:
        if _cache["data"] is not None and now - _cache["at"] < STATUS_TTL and not wake:
            return _cache["data"]
        async with httpx.AsyncClient(timeout=httpx.Timeout(9.0, connect=5.0), follow_redirects=True) as c:
            res = await asyncio.gather(*[_probe(c, p) for p in REGISTRY["projects"]])
        auth_state = "unconfigured"
        try:
            async with httpx.AsyncClient(timeout=9.0) as c:
                r = await c.get(f"{AUTH_URL}/health")
                auth_state = "up" if r.status_code == 200 else "degraded"
        except httpx.HTTPError:
            auth_state = "waking"
        data = {"checked_at": int(now), "projects": {r["id"]: r for r in res}, "auth": auth_state}
        _cache.update(at=now, data=data)
        return data


@app.get("/")
def index():
    return FileResponse(BASE / "static" / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/", NoCacheStatic(directory=BASE / "static"), name="static")
