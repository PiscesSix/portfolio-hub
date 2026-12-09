"""Kiem tra song toan he thong tren moi truong that: 1 tai khoan Hub -> token duoc DA1..DA4 chap nhan.

    python scripts/smoke_prod.py            # tao tai khoan thu moi lan chay (ten smoke_<time>)
"""
import json
import sys
import time
import urllib.error
import urllib.request

AUTH = "https://psix-hub-auth.onrender.com"
PORTAL = "https://psix-hub-portal.onrender.com"
APPS = {
    "da1": ("https://iris-svm-fastapi-uvo0.onrender.com", "/db/auth/me"),
    "da2": ("https://breast-cancer-svm-api-f2qq.onrender.com", "/db/auth/me"),
    "da3": ("https://air-quality-forecast-platform-uus0.onrender.com", "/api/v1/auth/me"),
    "da4": ("https://moviematch-api-fqmq.onrender.com", "/api/me"),
}
fails = []


def call(method, url, body=None, token=None, timeout=90):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    t = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read() or b"null"), time.time() - t
    except urllib.error.HTTPError as e:
        return e.code, None, time.time() - t


def check(name, ok, extra=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  {extra}" if extra else ""))
    if not ok:
        fails.append(name)


user = f"smoke_{int(time.time())}"
st, d, dt = call("POST", f"{AUTH}/register", {"username": user, "password": "Smoke-pass-2026", "display_name": "Smoke"})
check("auth: register", st == 201, f"{dt:.1f}s")
token = d["access_token"]
st, _, _ = call("POST", f"{AUTH}/login", {"username": user, "password": "wrong-pass-1"})
check("auth: sai mat khau -> 401", st == 401)
st, d2, _ = call("POST", f"{AUTH}/login", {"username": user.upper(), "password": "Smoke-pass-2026"})
check("auth: login khong phan biet hoa thuong", st == 200)
st, j, _ = call("GET", f"{AUTH}/.well-known/jwks.json")
check("auth: JWKS chi co khoa cong khai", st == 200 and j["keys"] and all("d" not in k for k in j["keys"]))
for pid, (base, path) in APPS.items():
    st, me, dt = call("GET", base + path, token=token)
    check(f"{pid}: chap nhan token Hub", st == 200, f"{dt:.1f}s")
    st, _, _ = call("GET", base + path, token=token[:-4] + "AAAA")
    check(f"{pid}: tu choi token bi sua", st == 401)
    st, _, _ = call("GET", base + path)
    check(f"{pid}: khong token -> 401", st == 401)
st, d, _ = call("GET", f"{PORTAL}/api/projects")
check("portal: danh muc 4 du an + lien ket dang nhap", st == 200 and len(d["projects"]) == 4 and d["auth"]["url"].startswith("https://"))
import urllib.request as _u
html = _u.urlopen(_u.Request(AUTH + "/dang-nhap", headers={"User-Agent": "smoke"}), timeout=30).read().decode()
check("auth: trang dang nhap doc lap", "Tài khoản chung" in html)
st, cfg, _ = call("GET", f"{AUTH}/config.json")
check("auth: config.json cho phep portal + 4 ung dung", st == 200 and len(cfg["allowed_return_origins"]) == 5)
base = APPS["da4"][0]
st, _, _ = call("PUT", f"{base}/api/watchlist/1", token=token)
check("da4: them xem sau", st == 204)
st, w, _ = call("GET", f"{base}/api/watchlist", token=token)
check("da4: doc xem sau", st == 200 and w["count"] == 1)
st, _, _ = call("DELETE", f"{base}/api/watchlist/1", token=token)
check("da4: xoa xem sau", st == 204)
st, r, dt = call("GET", f"{base}/api/movies/1/similar")
check("da4: goi y phim (20 ket qua)", st == 200 and len(r["recommendations"]) == 20, f"{dt*1000:.0f}ms")
print("\nKET QUA:", "TAT CA DAT" if not fails else f"{len(fails)} LOI: {fails}")
sys.exit(1 if fails else 0)
