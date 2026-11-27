# ============================================================
# FILE: config.py
# All settings come from the .env file — no secrets in code.
# ============================================================
import os

from dotenv import load_dotenv

load_dotenv()


def _csv_env(name, default):
    raw = (os.getenv(name, default) or default).strip()
    if raw == "*":
        return "*"
    return [item.strip() for item in raw.split(",") if item.strip()]


class Config:
    """Central configuration for Flask, MySQL and JWT."""

    # Flask / server
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-me")
    DEBUG = os.getenv("FLASK_DEBUG", "1") == "1"
    APP_HOST = os.getenv("APP_HOST", "127.0.0.1")
    AUTO_OPEN_BROWSER = os.getenv("AUTO_OPEN_BROWSER", "1") == "1"   # ← NEW
    APP_PORT = int(os.getenv("APP_PORT", "5000"))

    # MySQL (phpMyAdmin / XAMPP)
    MYSQL_HOST = os.getenv("MYSQL_HOST", "127.0.0.1")
    MYSQL_PORT = int(os.getenv("MYSQL_PORT", "3306"))
    MYSQL_USER = os.getenv("MYSQL_USER", "root")
    MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
    MYSQL_DB = os.getenv("MYSQL_DB", "LoginDB")

    # JWT
    JWT_SECRET = os.getenv("JWT_SECRET", SECRET_KEY)
    JWT_ALGORITHM = "HS256"
    JWT_EXPIRES_MINUTES = int(os.getenv("JWT_EXPIRES_MINUTES", "60"))
    JWT_COOKIE_NAME = "access_token"
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "0") == "1"

    # Brute-force protection
    MAX_FAILED_ATTEMPTS = int(os.getenv("MAX_FAILED_ATTEMPTS", "5"))
    LOCKOUT_MINUTES = int(os.getenv("LOCKOUT_MINUTES", "10"))
    RATE_LIMIT_WINDOW = int(os.getenv("RATE_LIMIT_WINDOW", "60"))
    RATE_LIMIT_MAX = int(os.getenv("RATE_LIMIT_MAX", "15"))

    # CORS
    CORS_ENABLED = os.getenv("CORS_ENABLED", "0") == "1"
    CORS_ORIGINS = _csv_env("ALLOWED_ORIGINS", "*")