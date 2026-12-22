import importlib
import sys
from pathlib import Path

from fastapi.testclient import TestClient


def test_portal_chi_co_lien_ket():
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "portal"))
    for m in [m for m in sys.modules if m == "app" or m.startswith("app.")]:
        del sys.modules[m]
    mod = importlib.import_module("app.main")
    c = TestClient(mod.app)
    d = c.get("/api/projects").json()
    assert [p["id"] for p in d["projects"]] == ["da1", "da2", "da3", "da4"]
    assert d["auth"]["url"].startswith("https://")
    assert c.get("/").status_code == 200
    assert c.post("/login", json={}).status_code in (404, 405)


def _portal():
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "portal"))
    for m in [m for m in sys.modules if m == "app" or m.startswith("app.")]:
        del sys.modules[m]
    return importlib.import_module("app.main")


def test_status_kiem_tra_song_song_va_cache(monkeypatch):
    mod = _portal()
    calls = []
    monkeypatch.setattr(mod, "_probe", lambda t: (calls.append(t[0]) or (t[0], {"ok": t[0] != "da2", "ms": 5})))
    mod._status_cache.update(at=0.0, value=None)
    c = TestClient(mod.app)
    d = c.get("/api/status").json()
    assert set(d["services"]) == {"auth", "da1", "da2", "da3", "da4"} and d["services"]["da2"]["ok"] is False
    n = len(calls)
    c.get("/api/status")          # trong 25 s: dung cache, khong goi lai
    assert len(calls) == n


def test_cors_cho_thanh_chuyen_da():
    c = TestClient(_portal().app)
    r = c.get("/api/projects", headers={"Origin": "https://moviematch-api-fqmq.onrender.com"})
    assert r.headers["access-control-allow-origin"] == "*"
    assert c.get("/js/hub-switcher.js").status_code == 200


def test_portal_favicon():
    c = TestClient(_portal().app)
    assert c.get("/favicon.ico").status_code == 200 and c.get("/favicon.svg").status_code == 200
