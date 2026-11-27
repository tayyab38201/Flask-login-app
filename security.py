# ============================================================
# FILE: security.py
# Validation, JWT handling, rate limiting and token revocation.
# ============================================================
import re
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import g, request
from werkzeug.security import check_password_hash

from config import Config


class ApiError(Exception):
    """Raised anywhere; converted to JSON by the app error handler."""

    def __init__(self, message, status=400, **extra):
        super().__init__(message)
        self.message = message
        self.status = status
        self.extra = extra


# ---------------------------------------------------------------- validation
USERNAME_RE = re.compile(r"^[A-Za-z0-9_.\-]{3,50}$")
EMAIL_RE = re.compile(r"^[\w.+\-]+@[\w\-]+(\.[\w\-]+)+$")


def clean_str(value, limit=150):
    return (value or "").strip()[:limit]


def validate_username(username):
    if not username:
        return "Username is required"
    if not USERNAME_RE.match(username):
        return "3-50 characters: letters, numbers, dot, dash or underscore"
    return None


def validate_email(email):
    if email and not EMAIL_RE.match(email):
        return "Enter a valid email address"
    return None


def validate_password_required(password):
    """Login check — presence only; the hash decides validity."""
    if not password:
        return "Password is required"
    return None


def validate_password_strong(password):
    """Registration policy."""
    if not password:
        return "Password is required"
    if len(password) < 8:
        return "Password must be at least 8 characters"
    if not re.search(r"[A-Za-z]", password):
        return "Password must contain at least one letter"
    if not re.search(r"\d", password):
        return "Password must contain at least one number"
    return None


_DUMMY_HASH = "pbkdf2:sha256:600000$aaaaaaaaaaaaaaaa$" + "0" * 64


def burn_time(password):
    """Hash-check even when the user is unknown (timing equalisation)."""
    check_password_hash(_DUMMY_HASH, password or "x")


# ---------------------------------------------------------------- rate limit
class RateLimiter:
    """Fixed-window limiter keyed by any string (usually the IP)."""

    def __init__(self, window, maximum):
        self.window = window
        self.maximum = maximum
        self._hits = {}
        self._lock = threading.Lock()

    def allow(self, key):
        now = time.time()
        with self._lock:
            if len(self._hits) > 20000:
                self._prune(now)
            hits = [t for t in self._hits.get(key, []) if now - t < self.window]
            if len(hits) >= self.maximum:
                self._hits[key] = hits
                return False, max(1, int(self.window - (now - hits[0])) + 1)
            hits.append(now)
            self._hits[key] = hits
            return True, 0

    def _prune(self, now):
        stale = [k for k, v in self._hits.items() if not v or now - v[-1] > self.window]
        for k in stale:
            self._hits.pop(k, None)


class TokenBlocklist:
    """Revoked JWT ids (logout). Entries expire together with the token."""

    def __init__(self):
        self._data = {}
        self._lock = threading.Lock()

    def add(self, jti, exp_ts):
        with self._lock:
            self._data[jti] = exp_ts
            self._purge()

    def contains(self, jti):
        with self._lock:
            self._purge()
            return jti in self._data

    def _purge(self):
        now = time.time()
        for jti in [k for k, exp in self._data.items() if exp < now]:
            self._data.pop(jti, None)


blocklist = TokenBlocklist()


# ---------------------------------------------------------------- JWT
def create_token(user):
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=Config.JWT_EXPIRES_MINUTES)
    payload = {
        "sub": str(user["Id"]),
        "username": user["Username"],
        "jti": uuid.uuid4().hex,
        "iat": now,
        "nbf": now,
        "exp": exp,
    }
    token = jwt.encode(payload, Config.JWT_SECRET, algorithm=Config.JWT_ALGORITHM)
    return token, exp


def decode_token(token):
    try:
        payload = jwt.decode(token, Config.JWT_SECRET, algorithms=[Config.JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise ApiError("Session expired, please log in again", 401)
    except jwt.InvalidTokenError:
        raise ApiError("Invalid authentication token", 401)
    if blocklist.contains(payload.get("jti")):
        raise ApiError("Token has been revoked", 401)
    return payload


def token_from_request():
    header = request.headers.get("Authorization", "")
    if header.lower().startswith("bearer "):
        return header.split(" ", 1)[1].strip()
    return request.cookies.get(Config.JWT_COOKIE_NAME)


def current_payload(required=False):
    token = token_from_request()
    if not token:
        if required:
            raise ApiError("Authentication required", 401)
        return None
    try:
        return decode_token(token)
    except ApiError:
        if required:
            raise
        return None


def jwt_required(view):
    """Decorator protecting API endpoints."""
    @wraps(view)
    def wrapper(*args, **kwargs):
        g.current = current_payload(required=True)
        return view(*args, **kwargs)
    return wrapper


def set_auth_cookie(response, token, remember=False):
    max_age = 60 * 60 * 24 * 30 if remember else None  # session cookie otherwise
    response.set_cookie(
        Config.JWT_COOKIE_NAME, token,
        max_age=max_age,
        httponly=True,                        # JS cannot read it (XSS protection)
        secure=Config.SESSION_COOKIE_SECURE,  # True only behind HTTPS
        samesite="Lax",
        path="/",
    )
    return response


def clear_auth_cookie(response):
    response.delete_cookie(Config.JWT_COOKIE_NAME, path="/")
    return response