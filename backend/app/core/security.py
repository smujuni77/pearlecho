"""Password hashing and session tokens — stdlib only, no external auth deps.

Passwords are hashed with scrypt (N=2^14, r=8, p=1). Sessions are opaque
random tokens; only their SHA-256 hash is stored in the database.
"""

import base64
import hashlib
import hmac
import secrets

_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=32,
    )
    return "$".join(
        [
            "scrypt",
            str(_SCRYPT_N),
            str(_SCRYPT_R),
            str(_SCRYPT_P),
            base64.b64encode(salt).decode("ascii"),
            base64.b64encode(dk).decode("ascii"),
        ]
    )


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt_b64, hash_b64 = stored.split("$")
        n_int, r_int, p_int = int(n), int(r), int(p)
        # Bound the work factors so a corrupted/tampered hash cannot turn a
        # login into a CPU/memory denial-of-service.
        if not (2**10 <= n_int <= 2**20 and 1 <= r_int <= 32 and 1 <= p_int <= 16):
            return False
        dk = hashlib.scrypt(
            password.encode("utf-8"),
            salt=base64.b64decode(salt_b64),
            n=n_int,
            r=r_int,
            p=p_int,
            dklen=32,
        )
        return secrets.compare_digest(dk, base64.b64decode(hash_b64))
    except (ValueError, TypeError):
        return False


def hash_creator_key(key: str) -> str:
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def verify_creator_key(key: str, expected_hash: str) -> bool:
    """Constant-time comparison of a creator key against its stored hash."""
    return hmac.compare_digest(hash_creator_key(key), expected_hash)


def new_session_token() -> tuple[str, str]:
    """Return (plaintext_token, sha256_hex). Only the hash is persisted."""
    token = secrets.token_urlsafe(32)
    return token, hashlib.sha256(token.encode("utf-8")).hexdigest()


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()