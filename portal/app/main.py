"""Portal trung tam: trang gioi thieu ban than va 4 du an, chi gom cac duong lien ket.

Khong co dang nhap, khong co quan tri: dang nhap nam o dich vu Hub Auth doc lap (HUB_AUTH_URL).
"""
import json
import os
from pathlib import Path

from fastapi import FastAPI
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


class NoCacheStatic(StaticFiles):
    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        r.headers["Cache-Control"] = "no-cache"
        return r


@app.get("/health")
def health():
    return {"status": "ok", "service": "hub-portal"}


@app.get("/api/projects")
def projects():
    return REGISTRY


@app.get("/")
def index():
    return FileResponse(BASE / "static" / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/", NoCacheStatic(directory=BASE / "static"), name="static")
