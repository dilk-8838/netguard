from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


def _fernet() -> Fernet:
    key = settings.config_encryption_key.strip()
    if not key:
        raise RuntimeError("CONFIG_ENCRYPTION_KEY is not configured.")
    return Fernet(key.encode("utf-8"))


def encrypt_config_text(value: str) -> str:
    return _fernet().encrypt(value.encode("utf-8")).decode("utf-8")


def decrypt_config_text(value: str) -> str:
    try:
        return _fernet().decrypt(value.encode("utf-8")).decode("utf-8")
    except InvalidToken as exc:
        raise RuntimeError("Stored configuration data could not be decrypted.") from exc
