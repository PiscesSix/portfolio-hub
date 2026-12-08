"""Tao database rieng `hub_auth` tren Postgres da co (moi mo-dun mot database).

    ADMIN_DATABASE_URL='<External Database URL cua moviematch-db>' python scripts/provision_db.py

Script chi tao database neu chua co va in ra TEN database; khong in mat khau.
"""
import os
import sys

import psycopg
from psycopg import sql

url = os.environ.get("ADMIN_DATABASE_URL")
if not url:
    sys.exit("Thieu ADMIN_DATABASE_URL")
name = os.environ.get("NEW_DB", "hub_auth")
with psycopg.connect(url, autocommit=True) as conn:
    exists = conn.execute("SELECT 1 FROM pg_database WHERE datname = %s", (name,)).fetchone()
    if exists:
        print(f"database {name}: da ton tai")
    else:
        conn.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
        print(f"database {name}: da tao")
