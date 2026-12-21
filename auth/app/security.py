import time

import bcrypt
import jwt

from . import config
from .keys import active_key


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt(rounds=12)).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except ValueError:
        return False


def create_token(user: dict, sid: str | None = None) -> tuple[str, int]:
    now = int(time.time())
    k = active_key()
    payload = {"iss": config.ISSUER, "sub": str(user["id"]), "username": user["username"],
               "name": user.get("display_name") or user["username"], "role": user["role"],
               "iat": now, "exp": now + config.TOKEN_TTL_SECONDS}
    if sid:
        payload["sid"] = sid  # phien dang nhap: de Hub Auth thu hoi (logout toan cuc)
    return jwt.encode(payload, k["private_pem"], algorithm="RS256", headers={"kid": k["kid"]}), config.TOKEN_TTL_SECONDS


def decode_token(token: str) -> dict:
    k = active_key()
    header = jwt.get_unverified_header(token)
    from .keys import jwks
    jwk = next((x for x in jwks()["keys"] if x["kid"] == header.get("kid")), None)
    if jwk is None:
        raise jwt.InvalidTokenError("kid khong ton tai")
    pub = jwt.algorithms.RSAAlgorithm.from_jwk(jwk)
    return jwt.decode(token, pub, algorithms=["RS256"], issuer=config.ISSUER)
