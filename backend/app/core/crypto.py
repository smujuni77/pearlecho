"""Encryption at rest for escrowed creator keys.

Creator keys are hashed on the Cultural Object (for verification) and encrypted
with Fernet on the escrow ledger so a database dump does not expose usable
credentials. They are decrypted only in-process when an administrator issues a
key-recovery request to the contributor's registered email address.
"""

from __future__ import annotations

import base64
import hashlib
import logging
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings

logger = logging.getLogger("pearlecho.crypto")

DEFAULT_DEV_SECRET = "change-me-in-production"


class EscrowCryptoError(RuntimeError):
    """Raised when an escrowed key cannot be encrypted or decrypted."""


def _secret() -> str:
    secret = settings.escrow_encryption_key or settings.secret_key
    if not secret:
        raise EscrowCryptoError(
            "ESCROW_ENCRYPTION_KEY (or SECRET_KEY) must be set to encrypt creator keys."
        )
    if settings.is_production and secret == DEFAULT_DEV_SECRET:
        raise EscrowCryptoError(
            "ESCROW_ENCRYPTION_KEY (or SECRET_KEY) must be changed from the development default in production."
        )
    return secret


@lru_cache(maxsize=8)
def _fernet_for(secret: str) -> Fernet:
    key = base64.urlsafe_b64encode(hashlib.sha256(secret.encode("utf-8")).digest())
    return Fernet(key)


def encrypt_creator_key(plaintext: str) -> str:
    return _fernet_for(_secret()).encrypt(plaintext.encode("utf-8")).decode("ascii")


def decrypt_creator_key(ciphertext: str) -> str:
    try:
        return _fernet_for(_secret()).decrypt(ciphertext.encode("ascii")).decode("utf-8")
    except InvalidToken as exc:
        raise EscrowCryptoError("The escrowed creator key could not be decrypted.") from exc
