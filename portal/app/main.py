"""Portal trung tam: trang gioi thieu ban than va 4 du an, chi gom cac duong lien ket.

Khong co dang nhap, khong co quan tri: dang nhap nam o dich vu Hub Auth doc lap (HUB_AUTH_URL).
"""
import json
import os
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE = Path(__file__).resolve().parent.parent
REGISTRY = json.loads((BASE / "projects.json").read_text(encoding="utf-8"))
AUTH_URL = os.getenv("HUB_AUTH_URL", REGISTRY["auth"]["url"]).rstrip("/")
REGISTRY["auth"]["url"] = AUTH_URL
REGISTRY["auth"]["docs"] = AUTH_URL + "/docs"
# URL cac du an co the ghi de bang bien moi truong, vd PROJECT_URL_DA4=https://...
for p in REGISTRY["projects"]:
    u = os.getenv(f"PROJECT_URL_{p['id'].upper()}")
    if u:
        p["app_url"] = u.rstrip("/")
        p["api_docs"] = p["app_url"] + "/docs"

app = FastAPI(title="Portfolio Hub", version="2.0.0", docs_url=None, redoc_url=None, openapi_url=None)


# Thanh chuyen DA (hub-switcher.js) duoc nhung vao cac DA tren origin khac nen can doc /api/projects va /api/status.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET"], allow_headers=[], allow_credentials=False)

STATUS_TTL = 25          # giay: nhieu nguoi mo trang cung luc chi tao 1 vong kiem tra
PROBE_TIMEOUT = 4        # giay: dich vu free dang ngu se bi danh thuc, khong cho lau
_status_lock = threading.Lock()
_status_cache: dict = {"at": 0.0, "value": None}


def _probe(target: tuple[str, str]) -> tuple[str, dict]:
    key, url = target
    t0 = time.time()
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "hub-portal-status/1.0"})
        with urllib.request.urlopen(req, timeout=PROBE_TIMEOUT) as r:  # noqa: S310
            ok = 200 <= r.status < 400
    except urllib.error.HTTPError as e:
        ok = False if e.code >= 500 else True   # 4xx: service dang chay
    except Exception:
        ok = False
    return key, {"ok": ok, "ms": int((time.time() - t0) * 1000)}


def collect_status() -> dict:
    targets = [("auth", AUTH_URL + "/health")] + [(p["id"], p["health_url"]) for p in REGISTRY["projects"] if p.get("health_url")]
    with ThreadPoolExecutor(max_workers=len(targets)) as ex:
        return dict(ex.map(_probe, targets))


class NoCacheStatic(StaticFiles):
    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        r.headers["Cache-Control"] = "no-cache"
        return r


@app.get("/health")
def health():
    return {"status": "ok", "service": "hub-portal"}


@app.get("/api/status")
def status():
    """Kiem tra song song /health cua auth + 4 DA (cache 25 s). Dong thoi co tac dung danh thuc cac service Render free."""
    with _status_lock:
        if _status_cache["value"] is None or time.time() - _status_cache["at"] > STATUS_TTL:
            _status_cache.update(at=time.time(), value=collect_status())
        return {"checked_at": int(_status_cache["at"]), "services": _status_cache["value"]}


@app.get("/api/projects")
def projects():
    return REGISTRY


@app.get("/")
def index():
    return FileResponse(BASE / "static" / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/", NoCacheStatic(directory=BASE / "static"), name="static")
