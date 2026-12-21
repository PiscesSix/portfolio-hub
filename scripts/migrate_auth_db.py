"""Chuyen du lieu Hub Auth (users, signing_keys, login_events) tu schema `hub_auth` cua Postgres dung chung sang DB RIENG.

Giu nguyen `signing_keys` (kid + khoa rieng) nen token da cap van hop le, cac DA khong phai doi gi.

    SRC_DATABASE_URL=<postgres cu, vd moviematch-db External URL> \\
    DST_DATABASE_URL=<postgres moi cho auth> \\
    python scripts/migrate_auth_db.py            # mac dinh chi chay thu (khong ghi)
    python scripts/migrate_auth_db.py --apply    # ghi that (DST phai chua co user nao)

Sau do: dat DATABASE_URL=<DST> cho psix-hub-auth, bo `fromGroup: moviematch-db-shared`, deploy, kiem tra
/.well-known/jwks.json tra dung kid cu. Khong commit URL co mat khau.
"""
import os
import sys

from sqlalchemy import create_engine, text

SCHEMA = os.getenv("AUTH_DB_SCHEMA", "hub_auth")
TABLES = ["users", "signing_keys", "login_events"]


def url(name: str) -> str:
    u = os.environ.get(name)
    if not u:
        sys.exit(f"Thieu bien moi truong {name}")
    if u.startswith("postgres://"):
        u = "postgresql://" + u[len("postgres://"):]
    return u.replace("postgresql://", "postgresql+psycopg://", 1) if u.startswith("postgresql://") else u


def main(apply: bool) -> None:
    src = create_engine(url("SRC_DATABASE_URL"))
    dst = create_engine(url("DST_DATABASE_URL"))
    with src.connect() as s:
        data = {t: [dict(r) for r in s.execute(text(f'SELECT * FROM "{SCHEMA}"."{t}"')).mappings()] for t in TABLES}
    for t in TABLES:
        print(f"{t}: {len(data[t])} dong")
    if not data["signing_keys"]:
        sys.exit("Nguon khong co signing_keys: dung lai de khong lam mat khoa ky.")
    if not apply:
        print("Chay thu xong (them --apply de ghi).")
        return
    # Dung chinh code cua dich vu de tao bang o DST (schema mac dinh cua DB moi), roi chep du lieu giu nguyen id.
    os.environ["DATABASE_URL"] = url("DST_DATABASE_URL")
    os.environ["AUTH_DB_SCHEMA"] = "public"
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "auth"))
    from app import db  # noqa: E402
    db.init_db()
    with dst.begin() as d:
        if d.execute(text("SELECT count(*) FROM users")).scalar_one():
            sys.exit("DST da co user: huy de tranh ghi de.")
        for t in TABLES:
            for row in data[t]:
                cols = ", ".join(f'"{c}"' for c in row)
                vals = ", ".join(f":{c}" for c in row)
                d.execute(text(f'INSERT INTO "{t}" ({cols}) VALUES ({vals})'), row)
        d.execute(text("SELECT setval(pg_get_serial_sequence('users','id'), COALESCE((SELECT max(id) FROM users), 1))"))
        d.execute(text("SELECT setval(pg_get_serial_sequence('login_events','id'), COALESCE((SELECT max(id) FROM login_events), 1))"))
    print("Da chuyen xong.")


if __name__ == "__main__":
    main("--apply" in sys.argv)
