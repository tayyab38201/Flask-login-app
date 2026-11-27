# ============================================================
# FILE: app.py
# Flask application — page routes + REST API.
#
#   GET  /                   login page
#   GET  /congratulations    protected success page
#   POST /api/login          validate credentials -> JWT
#   POST /api/register       create account (bonus)
#   GET  /api/me             protected session info
#   POST /api/logout         revoke token + clear cookie
#   GET  /api/health         API + DB status
#
# Run:  python app.py
# ============================================================
import logging
import os
import threading
import time
import webbrowser
from datetime import datetime, timedelta, timezone

import pymysql
from flask import (Flask, g, jsonify, make_response, redirect,
                   render_template, request)
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config
from database import close_db, execute, query
from security import (ApiError, RateLimiter, blocklist, burn_time, clean_str,
                      create_token, current_payload, jwt_required,
                      set_auth_cookie, clear_auth_cookie, validate_email,
                      validate_password_strong, validate_username)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
log = logging.getLogger("nova")

login_limiter = RateLimiter(Config.RATE_LIMIT_WINDOW, Config.RATE_LIMIT_MAX)
register_limiter = RateLimiter(Config.RATE_LIMIT_WINDOW,
                               max(3, Config.RATE_LIMIT_MAX // 3))


# ==============================================================
# App factory
# ==============================================================
def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    app.json.sort_keys = False

    if Config.CORS_ENABLED:
        try:
            from flask_cors import CORS
            CORS(app, supports_credentials=True, origins=Config.CORS_ORIGINS)
        except ImportError:
            log.warning("flask-cors not installed -> CORS disabled")

    app.teardown_appcontext(close_db)

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    register_errors(app)
    register_pages(app)
    register_api(app)
    return app


# ==============================================================
# Error handlers (always JSON for /api/*)
# ==============================================================
def register_errors(app):
    @app.errorhandler(ApiError)
    def api_error(err):
        return jsonify({"success": False, "message": err.message, **err.extra}), err.status

    @app.errorhandler(pymysql.MySQLError)
    def db_error(err):
        log.error("MySQL error: %s", err)
        return jsonify({
            "success": False,
            "message": "Database unavailable. Start MySQL in XAMPP and import database.sql",
        }), 503

    @app.errorhandler(404)
    def not_found(_err):
        if request.path.startswith("/api/"):
            return jsonify({"success": False, "message": "Endpoint not found"}), 404
        return redirect("/")

    @app.errorhandler(405)
    def bad_method(_err):
        return jsonify({"success": False, "message": "Method not allowed"}), 405

    @app.errorhandler(500)
    def server_error(_err):
        log.exception("Unhandled error")
        return jsonify({"success": False, "message": "Internal server error"}), 500


# ==============================================================
# Page routes
# ==============================================================
def register_pages(app):
    @app.get("/")
    @app.get("/login")
    def login_page():
        if current_payload() is not None:
            return redirect("/congratulations")
        return render_template("login.html")

    @app.get("/congratulations")
    def congratulations_page():
        """Server-side protection: no valid cookie -> back to login."""
        if current_payload() is None:
            return redirect("/?error=auth")
        return render_template("congratulations.html")


# ==============================================================
# API routes
# ==============================================================
def register_api(app):

    @app.get("/api/health")
    def api_health():
        try:
            query("SELECT 1")
            db_status, ok = "connected", True
        except Exception as exc:
            db_status, ok = f"unreachable: {str(exc)[:140]}", False
        return jsonify({
            "success": ok,
            "message": "API is running",
            "database": db_status,
            "time": datetime.now(timezone.utc).isoformat(),
        }), (200 if ok else 503)

    # ---------------------------------------------------------- register
    @app.post("/api/register")
    def api_register():
        allowed, retry_after = register_limiter.allow(f"reg:{request.remote_addr}")
        if not allowed:
            raise ApiError("Too many requests, slow down", 429, retry_after=retry_after)

        data = request.get_json(silent=True) or {}
        username = clean_str(data.get("username"), 50)
        email = clean_str(data.get("email"), 120)
        password = data.get("password") or ""

        field_errors = {}
        for key, err in (("username", validate_username(username)),
                         ("email", validate_email(email)),
                         ("password", validate_password_strong(password))):
            if err:
                field_errors[key] = err
        if field_errors:
            raise ApiError("Please fix the highlighted fields", 400,
                           field_errors=field_errors)

        if query("SELECT Id FROM Users WHERE Username = %s", (username,), one=True):
            raise ApiError("That username is already taken", 409,
                           field_errors={"username": "Username already exists"})

        execute(
            "INSERT INTO Users (Username, Email, PasswordHash) VALUES (%s, %s, %s)",
            (username, email or None, generate_password_hash(password)),
        )
        log.info("New account registered: '%s'", username)
        return jsonify({
            "success": True,
            "message": f"Account created for '{username}'. You can sign in now.",
        }), 201

    # ---------------------------------------------------------- login
    @app.post("/api/login")
    def api_login():
        allowed, retry_after = login_limiter.allow(f"login:{request.remote_addr}")
        if not allowed:
            raise ApiError("Too many login attempts. Try again later.", 429,
                           retry_after=retry_after)

        data = request.get_json(silent=True) or {}
        username = clean_str(data.get("username"), 50)
        password = data.get("password") or ""
        remember = bool(data.get("remember"))

        field_errors = {}
        if not username:
            field_errors["username"] = "Username is required"
        if not password:
            field_errors["password"] = "Password is required"
        if field_errors:
            raise ApiError("Username and password are required", 400,
                           field_errors=field_errors)

        # 1. parameterized lookup
        user = query(
            "SELECT Id, Username, Email, PasswordHash, IsActive, "
            "       FailedAttempts, LockedUntil "
            "FROM Users WHERE Username = %s LIMIT 1",
            (username,), one=True,
        )

        generic = ApiError("Invalid username or password", 401)

        # 2. account lockout
        if user and user.get("LockedUntil"):
            locked_until = user["LockedUntil"]
            if locked_until.tzinfo is None:
                locked_until = locked_until.replace(tzinfo=timezone.utc)
            if locked_until > datetime.now(timezone.utc):
                minutes_left = int(
                    (locked_until - datetime.now(timezone.utc)).total_seconds() // 60
                ) + 1
                raise ApiError(
                    f"Account temporarily locked. Try again in ~{minutes_left} min.", 423)

        # 3. unknown/disabled user — equal response time, generic message
        if not user or not user["IsActive"]:
            burn_time(password)
            raise generic

        # 4. verify hash
        if not check_password_hash(user["PasswordHash"], password):
            attempts = (user["FailedAttempts"] or 0) + 1
            lock_time = None
            if attempts >= Config.MAX_FAILED_ATTEMPTS:
                lock_time = datetime.now(timezone.utc) + timedelta(
                    minutes=Config.LOCKOUT_MINUTES)
                attempts = 0
            execute(
                "UPDATE Users SET FailedAttempts = %s, LockedUntil = %s WHERE Id = %s",
                (attempts, lock_time, user["Id"]),
            )
            if lock_time:
                raise ApiError(
                    f"Too many failed attempts. Account locked for "
                    f"{Config.LOCKOUT_MINUTES} minutes.", 423)
            remaining = max(Config.MAX_FAILED_ATTEMPTS - attempts, 0)
            raise ApiError("Invalid username or password", 401,
                           attempts_remaining=remaining)

        # 5. success
        execute(
            "UPDATE Users SET FailedAttempts = 0, LockedUntil = NULL, "
            "       LastLoginAt = UTC_TIMESTAMP() WHERE Id = %s",
            (user["Id"],),
        )
        token, _exp = create_token(user)
        log.info("Successful login for '%s' from %s", user["Username"],
                 request.remote_addr)

        body = {
            "success": True,
            "message": "Login successful",
            "token": token,
            "token_type": "Bearer",
            "expires_in": Config.JWT_EXPIRES_MINUTES * 60,
            "redirect": "/congratulations",
            "user": {
                "id": user["Id"],
                "username": user["Username"],
                "email": user.get("Email"),
            },
        }
        return set_auth_cookie(make_response(jsonify(body), 200), token,
                               remember=remember)

    # ---------------------------------------------------------- me
    @app.get("/api/me")
    @jwt_required
    def api_me():
        payload = g.current
        user = query(
            "SELECT Id, Username, Email, LastLoginAt, CreatedAt "
            "FROM Users WHERE Id = %s",
            (payload["sub"],), one=True,
        )
        if not user:
            raise ApiError("Account no longer exists", 404)
        return jsonify({
            "success": True,
            "message": "Authenticated",
            "user": {
                "id": user["Id"],
                "username": user["Username"],
                "email": user.get("Email"),
                "last_login_at": user["LastLoginAt"].isoformat()
                                 if user["LastLoginAt"] else None,
                "member_since": user["CreatedAt"].date().isoformat()
                                if user["CreatedAt"] else None,
            },
            "session": {
                "issued_at": datetime.fromtimestamp(payload["iat"], timezone.utc).isoformat(),
                "expires_at": datetime.fromtimestamp(payload["exp"], timezone.utc).isoformat(),
                "expires_in_seconds": max(0, int(payload["exp"] - time.time())),
            },
        }), 200

    # ---------------------------------------------------------- logout
    @app.post("/api/logout")
    def api_logout():
        payload = current_payload()
        if payload:
            blocklist.add(payload["jti"], payload["exp"])
            log.info("Token revoked for '%s'", payload.get("username"))
        resp = make_response(jsonify({
            "success": True,
            "message": "Logged out successfully",
            "redirect": "/?loggedout=1",
        }), 200)
        return clear_auth_cookie(resp)


# ==============================================================
# Entry point
# ==============================================================
app = create_app()


def _auto_open_enabled() -> bool:
    """config.py mein AUTO_OPEN_BROWSER na ho tab bhi kaam kare."""
    if hasattr(Config, "AUTO_OPEN_BROWSER"):
        return bool(Config.AUTO_OPEN_BROWSER)
    return os.getenv("AUTO_OPEN_BROWSER", "1") == "1"


def _database_check():
    """Startup par ek dafa DB ping — masla ho toh foran pata chal jaye."""
    try:
        with app.app_context():
            query("SELECT 1")
        return True, "connected"
    except Exception as exc:
        return False, str(exc)[:110]


def _banner(url: str, db_ok: bool, db_info: str) -> None:
    bar = "=" * 68
    db_line = "MySQL      :  [OK] connected" if db_ok else "MySQL      :  [!!] NOT connected"
    print("\n" + bar)
    print("   Nova Console   |   Flask + MySQL + JWT")
    print(bar)
    print(f"   LOGIN PAGE   ->  {url}")
    print(f"   HEALTH CHECK ->  {url}api/health")
    print(f"   CONGRATS     ->  {url}congratulations")
    print(f"   phpMyAdmin   ->  http://localhost/phpmyadmin")
    print(bar)
    print(f"   {db_line}")
    if not db_ok:
        print(f"                {db_info}")
        print("                -> XAMPP mein MySQL Start karo + database.sql import karo")
        print(f"                -> .env check karo (MYSQL_USER / MYSQL_PASSWORD / MYSQL_DB)")
    print("   Demo logins  :  admin / Admin@123   |   john_doe / John@1234")
    print(bar)
    print("   Link kholne ke liye:  VS Code terminal mein  Ctrl + Click")
    print("   Server band karne ke liye:  Ctrl + C")
    print(bar + "\n")


def _open_browser(url: str) -> None:
    try:
        webbrowser.open_new_tab(url)
        log.info("Browser opened -> %s", url)
    except Exception:
        log.warning("Browser auto-open nahi hua. Manually kholo: %s", url)


if __name__ == "__main__":
    host = Config.APP_HOST
    port = Config.APP_PORT
    shown_host = "127.0.0.1" if host in ("0.0.0.0", "::") else host
    url = f"http://{shown_host}:{port}/"

    # Flask debug mode script ko 2 dafa chalata hai (reloader parent + child).
    # Is guard se banner / DB check / browser sirf EK dafa chalte hain.
    reloader_child = os.environ.get("WERKZEUG_RUN_MAIN") == "true"
    first_run = reloader_child or not Config.DEBUG

    if first_run:
        ok, info = _database_check()
        _banner(url, ok, info)

        if _auto_open_enabled():
            timer = threading.Timer(1.2, _open_browser, args=[url])
            timer.daemon = True
            timer.start()

    try:
        app.run(host=host, port=port, debug=Config.DEBUG, use_reloader=Config.DEBUG)
    except OSError as exc:
        print(f"\n[ERROR] Port {port} available nahi hai -> {exc}")
        print(f"   Fix: .env file mein  APP_PORT=5001  likho, phir dobara chalao.\n")
    except KeyboardInterrupt:
        print("\n\nServer stopped. Allah Hafiz!\n")