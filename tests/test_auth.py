import importlib
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "auth"))
sys.path.insert(0, str(ROOT / "packages" / "hub_auth_client"))


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path/'a.db'}")
    monkeypatch.setenv("AUTH_ISSUER", "http://testserver")
    for m in [m for m in sys.modules if m == "app" or m.startswith("app.")]:
        del sys.modules[m]
    main = importlib.import_module("app.main")
    from fastapi.testclient import TestClient
    with TestClient(main.app) as c:
        yield c


def test_register_login_me_and_jwks(client):
    r = client.post("/register", json={"username": "hoa", "password": "matkhau123", "display_name": "Hoa"})
    assert r.status_code == 201
    tok = r.json()["access_token"]
    assert client.post("/register", json={"username": "HOA", "password": "matkhau123"}).status_code == 409
    me = client.get("/me", headers={"Authorization": f"Bearer {tok}"}).json()
    assert me["username"] == "hoa" and me["role"] == "user"
    login = client.post("/login", json={"username": "Hoa", "password": "matkhau123"})
    assert login.status_code == 200
    assert client.post("/login", json={"username": "hoa", "password": "sai"}).status_code == 401
    assert client.get("/me").status_code == 401
    assert client.get("/me", headers={"Authorization": "Bearer abc"}).status_code == 401
    keys = client.get("/.well-known/jwks.json").json()["keys"]
    assert keys and "d" not in keys[0] and keys[0]["alg"] == "RS256"


def test_third_party_verifies_with_public_jwks_only(client, monkeypatch):
    import hub_auth_client as hc
    tok = client.post("/register", json={"username": "ann", "password": "matkhau123"}).json()["access_token"]
    jwks = client.get("/.well-known/jwks.json").json()
    v = hc.HubVerifier("http://x/jwks", "http://testserver")
    monkeypatch.setattr(v, "_refresh", lambda: v._keys.update(
        {k["kid"]: hc.jwt.algorithms.RSAAlgorithm.from_jwk(k) for k in jwks["keys"]}) or setattr(v, "_fetched", __import__("time").time()))
    assert v.verify(tok)["username"] == "ann"
    with pytest.raises(hc.HubAuthError):
        v.verify(tok[:-3] + "abc")
    with pytest.raises(hc.HubAuthError):
        hc.HubVerifier("http://x/jwks", "http://other").verify(tok)


def test_rate_limit(client):
    client.post("/register", json={"username": "bob", "password": "matkhau123"})
    codes = [client.post("/login", json={"username": "bob", "password": "x"}).status_code for _ in range(7)]
    assert codes[:5] == [401] * 5 and codes[5] == 429


def test_ui_doc_lap_va_cau_hinh(client):
    page = client.get("/dang-nhap")
    assert page.status_code == 200 and "Tài khoản chung" in page.text
    assert client.get("/").status_code == 200
    cfg = client.get("/config.json").json()
    assert len(cfg["apps"]) == 4
    assert "https://moviematch-api-fqmq.onrender.com" in cfg["allowed_return_origins"]
    assert all(o.startswith("http") and "/" not in o[8:] for o in cfg["allowed_return_origins"])


def test_logout_thu_hoi_phien(client):
    tok = client.post("/register", json={"username": "lo1", "password": "matkhau123"}).json()["access_token"]
    h = {"Authorization": f"Bearer {tok}"}
    assert client.get("/session", headers=h).status_code == 200
    # dang nhap lai tao phien thu hai, doc lap
    tok2 = client.post("/login", json={"username": "lo1", "password": "matkhau123"}).json()["access_token"]
    assert client.post("/logout", headers=h).json() == {"ok": True}
    assert client.get("/session", headers=h).status_code == 401
    assert client.get("/session", headers={"Authorization": f"Bearer {tok2}"}).status_code == 200
    assert client.get("/session").status_code == 401


def test_cors_cho_phep_origin_cua_da(client, monkeypatch):
    import app.main as m
    assert "https://moviematch-api-fqmq.onrender.com" in [o for mw in m.app.user_middleware for o in mw.kwargs.get("allow_origins", [])] or "*" in config_origins()
    r = client.options("/session", headers={"Origin": "https://moviematch-api-fqmq.onrender.com",
                                            "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization"})
    assert r.headers.get("access-control-allow-origin") in ("https://moviematch-api-fqmq.onrender.com", "*")


def config_origins():
    import app.config as c
    return c.CORS_ORIGINS


def test_favicon(client):
    r = client.get("/favicon.ico")
    assert r.status_code == 200 and r.headers["content-type"].startswith("image/")
    assert client.get("/assets/favicon.svg").status_code == 200
