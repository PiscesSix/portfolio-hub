"""Kiem tra SSO tren moi truong that (can mang). Tao 1 tai khoan thu moi lan chay.

    python scripts/e2e_sso.py

Kiem: dang ky -> token duoc DA1-DA4 chap nhan; /ready + /model/info cua 4 DA; thanh chuyen DA phuc vu duoc tu portal;
tai khoan thuong bi 403 khi train (DA1, DA2). Gom ca logout toan cuc (thu hoi phien o Hub Auth).
"""
import json
import sys
import time
import urllib.error
import urllib.request

AUTH = "https://psix-hub-auth.onrender.com"
PORTAL = "https://psix-hub-portal.onrender.com"
APPS = {
    "da1": ("https://iris-svm-fastapi-uvo0.onrender.com", "/db/auth/me", "/regression/train"),
    "da2": ("https://breast-cancer-svm-api-f2qq.onrender.com", "/db/auth/me", "/models/train"),
    "da3": ("https://air-quality-forecast-platform-uus0.onrender.com", "/api/v1/auth/me", None),
    "da4": ("https://moviematch-api-fqmq.onrender.com", "/api/me", None),
}
fails: list[str] = []


def call(method, url, body=None, token=None, timeout=90):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:  # noqa: S310
            raw = r.read()
            return r.status, (json.loads(raw) if raw[:1] in (b"{", b"[") else raw.decode(errors="replace")), r.headers
    except urllib.error.HTTPError as e:
        return e.code, {}, e.headers


def check(name, ok, extra=""):
    print(("OK   " if ok else "FAIL ") + name + (f"  {extra}" if extra else ""))
    if not ok:
        fails.append(name)


def main():
    user = f"e2e_{int(time.time())}"
    s, j, _ = call("POST", AUTH + "/register", {"username": user, "password": "e2e-pass-1234", "display_name": "E2E"})
    check("dang ky tai khoan thu tai Hub Auth", s == 201, f"[{s}]")
    token = j.get("access_token") if isinstance(j, dict) else None
    if not token:
        sys.exit("Khong co token, dung.")
    for id_, (base, me, train) in APPS.items():
        s, j, _ = call("GET", base + me, token=token)
        check(f"{id_}: token Hub duoc chap nhan ({me})", s == 200, f"[{s}]")
        s, _, _ = call("GET", base + "/ready")
        check(f"{id_}: GET /ready", s == 200, f"[{s}]")
        s, j, _ = call("GET", base + "/model/info")
        check(f"{id_}: GET /model/info", s == 200 and isinstance(j, dict) and "service" in j, f"[{s}]")
        if train:
            s, _, _ = call("POST", base + train, token=token)
            check(f"{id_}: tai khoan thuong bi 403 khi train", s == 403, f"[{s}]")
    s, body, h = call("GET", PORTAL + "/js/hub-switcher.js")
    check("portal phuc vu hub-switcher.js", s == 200)
    s, j, h = call("GET", PORTAL + "/api/status")
    check("portal /api/status (auth + 4 DA)", s == 200 and isinstance(j, dict) and len(j.get("services", {})) == 5)
    # Dang xuat toan cuc: thu hoi phien o Hub Auth; thanh chuyen o moi DA hoi /session va se xoa token cua DA do.
    s, _, _ = call("GET", AUTH + "/session", token=token)
    check("Hub Auth: /session dang hieu luc truoc khi dang xuat", s == 200, f"[{s}]")
    s, _, _ = call("POST", AUTH + "/logout", token=token)
    check("Hub Auth: POST /logout", s == 200, f"[{s}]")
    s, _, _ = call("GET", AUTH + "/session", token=token)
    check("sau logout: /session = 401 (DA1-DA4 deu thay phien het qua thanh chuyen)", s == 401, f"[{s}]")
    print("Luu y: backend cac DA van chap nhan JWT toi khi het han (12 h); viec 'mat phien' xay ra o trinh duyet qua hub-switcher.")
    print("\n" + ("TAT CA DAT" if not fails else f"{len(fails)} kiem tra that bai: {fails}"))
    sys.exit(1 if fails else 0)


main()
