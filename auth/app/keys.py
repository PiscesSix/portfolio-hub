"""Khoa ky RS256: sinh mot lan, luu trong DB cua dich vu auth, cong khai qua JWKS.

Khoa rieng chi nam o dich vu auth; cac du an chi can JWKS (khoa cong khai) de xac minh token,
khong giu mat khau hay bi mat dung chung.
"""
import base64
import json
import secrets
import threading

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from sqlalchemy import select

from .db import engine, signing_keys

_lock = threading.Lock()
_cache: dict = {}


def _b64(n: int) -> str:
    return base64.urlsafe_b64encode(n.to_bytes((n.bit_length() + 7) // 8, "big")).rstrip(b"=").decode()


def _generate() -> dict:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    kid = secrets.token_hex(8)
    nums = key.public_key().public_numbers()
    jwk = {"kty": "RSA", "use": "sig", "alg": "RS256", "kid": kid, "n": _b64(nums.n), "e": _b64(nums.e)}
    pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                            serialization.NoEncryption()).decode()
    return {"kid": kid, "private_pem": pem, "public_jwk": json.dumps(jwk)}


def active_key() -> dict:
    """Khoa moi nhat; tao neu chua co (khoa an toan khi nhieu worker khoi dong cung luc nho khoa DB)."""
    with _lock:
        if _cache:
            return _cache
        with engine.begin() as c:
            row = c.execute(select(signing_keys).order_by(signing_keys.c.created_at.desc())).mappings().first()
            if row is None:
                row = _generate()
                c.execute(signing_keys.insert().values(**row))
        _cache.update(kid=row["kid"], private_pem=row["private_pem"], public_jwk=json.loads(row["public_jwk"]))
        return _cache


def jwks() -> dict:
    with engine.connect() as c:
        rows = c.execute(select(signing_keys.c.public_jwk)).scalars().all()
    active_key()
    if not rows:
        with engine.connect() as c:
            rows = c.execute(select(signing_keys.c.public_jwk)).scalars().all()
    return {"keys": [json.loads(r) for r in rows]}
