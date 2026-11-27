# 🔐 Flask Login App — Full-Stack Authentication System

<div align="center">

![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.0-000000?style=for-the-badge&logo=flask&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-Auth-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

**A production-shaped login system with a live authentication pipeline visualizer.**

Built with Flask (Python) · MySQL / phpMyAdmin · Vanilla JavaScript · JWT
<img width="1325" height="609" alt="image" src="https://github.com/user-attachments/assets/27f13eb2-c219-4f59-b32e-81a7d56081de" />
<img width="1304" height="618" alt="image" src="https://github.com/user-attachments/assets/5b249491-b450-474f-a47b-19c5ef290eac" />
<img width="667" height="601" alt="image" src="https://github.com/user-attachments/assets/c59cfe91-84ba-4e49-b4ad-56262505744a" />


[Features](#-features) · [Quick Start](#-quick-start) · [Full Setup](#-complete-installation-guide) · [API Docs](#-api-reference) · [Architecture](#-how-it-works) · [Troubleshooting](#-troubleshooting)

</div>

---

## 📖 Overview

This is a complete full-stack authentication application where the browser communicates with a Python REST API, the API validates credentials against a MySQL database using **parameterized queries**, verifies a **PBKDF2-SHA256 password hash**, and issues a **signed JWT** stored in an `httpOnly` cookie.

What makes it different: the login screen includes a **live authentication trace panel** that visualizes the exact `Browser → Flask → MySQL` round trip in real time — showing the parameterized SQL query, a live PBKDF2 hash preview, and a timestamped request log with real HTTP status codes.

> ⚠️ **Educational project.** See [Security Notes](#-security-notes) before deploying to production.

---

## ✨ Features

### 🔑 Authentication & Session Management
| Feature | Description |
|---|---|
| **User Login** | Username + password validation against MySQL |
| **User Registration** | Self-service account creation with server-side validation |
| **JWT Sessions** | Signed tokens with `sub`, `username`, `jti`, `iat`, `nbf`, `exp` claims |
| **httpOnly Cookies** | Token stored in `httpOnly` + `SameSite=Lax` cookie (XSS-resistant) |
| **Bearer Token Support** | Also accepts `Authorization: Bearer <token>` for API clients / Postman |
| **Remember Me** | Optional 30-day persistent session vs. browser-session cookie |
| **Token Revocation** | Logout adds the token `jti` to a server-side blocklist — tokens cannot be replayed |
| **Protected Pages** | `/congratulations` verified **server-side** (redirect) *and* client-side (`GET /api/me`) |
| **Live Expiry Countdown** | Success page shows remaining token lifetime and auto-locks on expiry |

### 🛡️ Security
| Feature | Description |
|---|---|
| **Password Hashing** | `pbkdf2:sha256:600000` with a unique random salt per user — never plain text |
| **Parameterized SQL** | Every query uses `%s` placeholders — SQL injection safe by design |
| **Rate Limiting** | Fixed-window per-IP limiter on login & register endpoints (auto-pruning) |
| **Account Lockout** | 5 consecutive failures → account locked for 10 minutes (HTTP `423`) |
| **Attempts Remaining** | Failed responses tell the user how many tries are left |
| **Timing-Attack Mitigation** | A dummy hash check runs for unknown users so response time stays constant |
| **No User Enumeration** | Same generic message for "user not found" and "wrong password" |
| **Security Headers** | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` on every response |
| **Secrets in `.env`** | No credentials hard-coded; `.env` is git-ignored |
| **Input Sanitization** | Length-capped, trimmed, regex-validated username / email / password |

### 🎨 Login Page UI
| Feature | Description |
|---|---|
| **Live Auth Pipeline** | Animated `Browser → Flask → MySQL` nodes with flowing data packets per stage |
| **Real-Time Trace Log** | Timestamped, color-coded log of every request, SQL step and HTTP status |
| **Parameterized SQL Preview** | Shows the bound parameter live as you type — proves values are never concatenated |
| **PBKDF2 Hash Preview** | Real client-side hash via WebCrypto (`deriveBits`) updates as you type |
| **Trace Controls** | Toggle SQL panel · Toggle Hash panel · Toggle Motion · Replay last trace · Clear log |
| **Live API Health Pill** | Pings `GET /api/health` on load + every 45s, shows API & MySQL status |
| **Animated Lattice Canvas** | Palette-aware particle network, DPR-capped, pauses when tab is hidden |
| **Dark / Light Theme** | One-click toggle, persisted in `localStorage`, shared across both pages |
| **Password Reveal** | Eye toggle with proper `aria-pressed` state |
| **Caps Lock Warning** | Detects Caps Lock while typing the password |
| **Password Strength Meter** | 4-segment live scoring (length, case mix, digits, symbols) |
| **Confirm-Match Indicator** | Green tick appears when both passwords match |
| **Inline + Server Validation** | Per-field errors from client checks *and* API `field_errors` |
| **Status-Coded Alerts** | Error banner shows the real HTTP code (`401`, `423`, `429`, `503`) |
| **Test Accounts Drawer** | Seeded demo logins with one-click autofill (incl. a deliberate `401` test) |
| **Loading & Success States** | Button spinner → morphs to green "Access granted" |
| **Success Transition** | Animated SVG checkmark + token preview before redirect |
| **Sign in ⇄ Create account** | Real-world bottom-link pattern with animated view swap |

### 🎉 Congratulations Page
| Feature | Description |
|---|---|
| **Confetti Celebration** | Canvas particle burst on successful login (respects reduced-motion) |
| **Animated Trophy** | Floating icon with expanding pulse rings |
| **Session Dashboard** | Username, email, avatar initial, sign-in time, auth method |
| **Expiry Countdown** | Live `mm:ss` token timer; auto-shows "Session expired" screen at zero |
| **Secure Logout** | Revokes token server-side, clears cookie, returns to login with a banner |
| **Celebrate Again** | Re-fires the confetti burst |
| **3D Card Tilt** | Subtle pointer-follow perspective transform (fine pointers only) |

### 📱 Responsive & Accessibility
- **3 breakpoints** — desktop 2-column (`>1040px`), tablet stacked (`≤1040px`), mobile compact (`≤560px`)
- On mobile the **auth card comes first**, trace panel second — primary task is never buried
- Pipeline switches from horizontal to vertical flow on small screens
- Full keyboard navigation, visible `:focus-visible` rings, `aria-live` alert regions
- `prefers-reduced-motion` honored — animations disabled, static canvas fallback
- `prefers-color-scheme` respected on first visit
- Custom palette-matched scrollbars, autofill styling, `<noscript>` fallback

### ⚙️ Developer Experience
- **Auto-opens the browser** on startup (single tab even with Flask's debug reloader)
- **Clickable URLs printed in the terminal** — `Ctrl + Click` in VS Code
- **Startup database check** — instantly tells you if MySQL is down
- **Friendly port-in-use error** with the exact fix
- **Clean `Ctrl + C` exit** — no ugly traceback
- **One-click launchers** — `start.bat` (Windows) / `start.sh` (macOS/Linux)
- **Modular backend** — `config` / `database` / `security` / `app` separation
- **Structured logging** with timestamps

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python 3.10+, Flask 3.0 |
| **Database** | MySQL 8 / MariaDB (via XAMPP + phpMyAdmin) |
| **DB Driver** | PyMySQL (+ `cryptography` for MySQL 8 auth) |
| **Auth** | PyJWT (HS256), Werkzeug Security (PBKDF2-SHA256) |
| **Config** | python-dotenv |
| **Frontend** | HTML5, CSS3 (custom properties, grid, flexbox), Vanilla JavaScript ES6 |
| **Fonts** | Inter Variable, JetBrains Mono Variable (Fontsource CDN) |
| **Graphics** | Canvas 2D API, inline SVG, WebCrypto API |

**Zero frontend frameworks. Zero build step.** Just Flask serving static files.

---

## 📁 Project Structure

```
Flask-login-app/
├── app.py                      # Flask app factory, routes, startup banner
├── config.py                   # Environment-driven configuration
├── database.py                 # MySQL layer — parameterized query helpers
├── security.py                 # JWT, validators, rate limiter, token blocklist
├── init_db.py                  # Optional: create DB + tables + sample users
├── database.sql                # Schema + seeded data (import in phpMyAdmin)
├── requirements.txt            # Python dependencies
├── .env.example                # Environment template (copy to .env)
├── .gitignore                  # Excludes .venv, .env, __pycache__
├── start.bat                   # Windows one-click launcher
├── start.sh                    # macOS / Linux one-click launcher
├── README.md
│
├── templates/
│   ├── login.html              # Sign in / Create account + live trace panel
│   └── congratulations.html    # Protected success page
│
└── static/
    ├── css/
    │   ├── auth.css            # Login page styles (self-contained)
    │   └── style.css           # Congratulations page styles
    └── js/
        ├── login.js            # API integration, trace engine, validation
        └── congrats.js         # Session check, countdown, confetti, logout
```

---

## ⚡ Quick Start

Already have Python + XAMPP installed? Five commands:

```bash
git clone https://github.com/tayyab38201/Flask-login-app.git
cd Flask-login-app
python -m venv .venv && .venv\Scripts\activate      # Windows
pip install -r requirements.txt
python init_db.py                                    # creates LoginDB + users
python app.py
```

Browser opens automatically at **http://127.0.0.1:5000/** 🎉

**Demo logins:** `admin / Admin@123` · `john_doe / John@1234`

---

## 📥 Complete Installation Guide

Follow every step if you're setting this up from scratch on **Windows 10/11 with VS Code**.

### Step 1 — Install the prerequisites

| Tool | Download | Important |
|---|---|---|
| **Python 3.10+** | [python.org/downloads](https://www.python.org/downloads/) | ✅ **Tick "Add python.exe to PATH"** during install |
| **XAMPP** | [apachefriends.org](https://www.apachefriends.org/) | Provides MySQL + phpMyAdmin |
| **Git** | [git-scm.com](https://git-scm.com/download/win) | Keep all default options |
| **VS Code** | [code.visualstudio.com](https://code.visualstudio.com/) | Editor |

Verify Python installed correctly:

```powershell
python --version
# Expected: Python 3.12.x
```

> ❌ If you see `'python' is not recognized` → reinstall Python **with the PATH checkbox ticked**.

### Step 2 — Recommended VS Code extensions

Press `Ctrl + Shift + X` and install:

- **Python** (Microsoft)
- **Pylance**
- **DotENV** — `.env` syntax highlighting
- **Prettier** — HTML/CSS/JS formatting
- **MySQL** (cweijan) — browse tables inside VS Code *(optional)*

### Step 3 — Clone the repository

```powershell
cd A:\Python
git clone https://github.com/tayyab38201/Flask-login-app.git
cd Flask-login-app
code .
```

> Or download the ZIP from GitHub → extract → **File ▸ Open Folder** in VS Code.

### Step 4 — Create & activate a virtual environment

Open the VS Code terminal (`` Ctrl + ` ``):

```powershell
# Windows (PowerShell)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**If PowerShell blocks the script:**

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

**Or simply use the `.bat` version (no policy issues):**

```powershell
.\.venv\Scripts\activate.bat
```

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
```

Your prompt should now show `(.venv)`:

```
(.venv) PS A:\Python\Flask-login-app>
```

> 💡 **Make it permanent:** `Ctrl + Shift + P` → **Python: Select Interpreter** → choose the `.venv` one. New terminals will auto-activate.

### Step 5 — Install dependencies

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Verify:

```powershell
python -c "import flask, pymysql, jwt; print('All dependencies OK')"
```

> Always use `python -m pip` instead of bare `pip` — it guarantees packages install into the **same interpreter** that runs the app.

### Step 6 — Start MySQL

1. Open **XAMPP Control Panel**
2. Click **Start** next to **MySQL** ✅ *(required)*
3. Click **Start** next to **Apache** *(needed for the phpMyAdmin UI)*
4. Open **http://localhost/phpmyadmin**

> ⚠️ **Port 3306 conflict?** If MySQL won't start, another MySQL service is running. Open `services.msc` → find `MySQL80` → **Stop**, then retry XAMPP.

### Step 7 — Create the database

Pick **one** option:

#### Option A — phpMyAdmin (GUI)

1. In phpMyAdmin, click the **SQL** tab
2. Open `database.sql` from this repo, copy **all** of it
3. Paste into the SQL box → click **Go**
4. You should now see database **`LoginDB`** with table **`Users`** and 2 rows

*Alternatively:* **Import** tab → **Choose File** → select `database.sql` → **Go**

#### Option B — Python script (terminal)

```powershell
python init_db.py
```

Expected output:

```
  + created 'admin' (password: Admin@123)
  + created 'john_doe' (password: John@1234)

Database 'LoginDB' is ready. Refresh phpMyAdmin to see it.
```

### Step 8 — Configure environment variables

```powershell
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Open `.env` and adjust:

```ini
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=          # XAMPP default is EMPTY
MYSQL_DB=LoginDB

JWT_SECRET=paste-a-long-random-string-here
SECRET_KEY=another-long-random-string

APP_PORT=5000
AUTO_OPEN_BROWSER=1
```

> 🔒 `.env` is git-ignored. **Never commit it.** Only `.env.example` belongs in the repo.

### Step 9 — Run the application

```powershell
python app.py
```

You'll see:

```
====================================================================
   Nova Console   |   Flask + MySQL + JWT
====================================================================
   LOGIN PAGE   ->  http://127.0.0.1:5000/
   HEALTH CHECK ->  http://127.0.0.1:5000/api/health
   CONGRATS     ->  http://127.0.0.1:5000/congratulations
   phpMyAdmin   ->  http://localhost/phpmyadmin
====================================================================
   MySQL      :  [OK] connected
   Demo logins  :  admin / Admin@123   |   john_doe / John@1234
====================================================================
   Link kholne ke liye:  VS Code terminal mein  Ctrl + Click
   Server band karne ke liye:  Ctrl + C
====================================================================
```

The browser opens automatically after ~1 second. You can also **Ctrl + Click** the link in the VS Code terminal.

### Step 10 — Test it

| Action | Credentials | Expected |
|---|---|---|
| ✅ Valid login | `admin` / `Admin@123` | Trace turns green → confetti Congratulations page |
| ✅ Valid login | `john_doe` / `John@1234` | Same |
| ❌ Wrong password | `admin` / `wrongpass` | Red `401` alert + attempts remaining |
| 🔒 Lockout | 5 wrong tries in a row | `423` — locked for 10 minutes |
| 📝 Register | New username + 8-char password | `201` → auto-switch to Sign in |
| 🚪 Logout | Click **Logout** | Token revoked → back to login with banner |
| 🛡️ Protection | Visit `/congratulations` after logout | Redirected to `/?error=auth` |

---

## 🔧 Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `FLASK_DEBUG` | `1` | Debug mode + auto-reload |
| `SECRET_KEY` | — | Flask session signing key |
| `APP_HOST` | `127.0.0.1` | Bind address |
| `APP_PORT` | `5000` | Server port |
| `AUTO_OPEN_BROWSER` | `1` | `1` = auto-open browser, `0` = terminal link only |
| `MYSQL_HOST` | `127.0.0.1` | MySQL host |
| `MYSQL_PORT` | `3306` | MySQL port |
| `MYSQL_USER` | `root` | MySQL user |
| `MYSQL_PASSWORD` | *(empty)* | MySQL password |
| `MYSQL_DB` | `LoginDB` | Database name |
| `JWT_SECRET` | falls back to `SECRET_KEY` | JWT signing secret |
| `JWT_EXPIRES_MINUTES` | `60` | Token lifetime |
| `SESSION_COOKIE_SECURE` | `0` | Set `1` **only** behind HTTPS |
| `MAX_FAILED_ATTEMPTS` | `5` | Failures before lockout |
| `LOCKOUT_MINUTES` | `10` | Lockout duration |
| `RATE_LIMIT_WINDOW` | `60` | Rate-limit window (seconds) |
| `RATE_LIMIT_MAX` | `15` | Max requests per window per IP |
| `CORS_ENABLED` | `0` | Enable cross-origin requests |
| `ALLOWED_ORIGINS` | `*` | Comma-separated origins |

---

## 🗄️ Database Schema

**Database:** `LoginDB` · **Table:** `Users` · **Engine:** InnoDB · **Charset:** `utf8mb4`

| Column | Type | Constraints | Purpose |
|---|---|---|---|
| `Id` | `INT` | `PRIMARY KEY`, `AUTO_INCREMENT` | User ID |
| `Username` | `VARCHAR(50)` | `NOT NULL`, `UNIQUE`, indexed | Login identifier |
| `Email` | `VARCHAR(120)` | nullable | Optional contact |
| `PasswordHash` | `VARCHAR(255)` | `NOT NULL` | `pbkdf2:sha256:600000$salt$hash` |
| `IsActive` | `TINYINT(1)` | default `1` | Soft-disable an account |
| `FailedAttempts` | `INT` | default `0` | Brute-force counter |
| `LockedUntil` | `DATETIME` | nullable | Temporary lockout expiry |
| `LastLoginAt` | `DATETIME` | nullable | Audit trail |
| `CreatedAt` | `DATETIME` | default `CURRENT_TIMESTAMP` | Audit trail |
| `UpdatedAt` | `DATETIME` | `ON UPDATE CURRENT_TIMESTAMP` | Audit trail |

### Seeded accounts

| Username | Password | Email |
|---|---|---|
| `admin` | `Admin@123` | admin@novaconsole.test |
| `john_doe` | `John@1234` | john@novaconsole.test |

Passwords are stored **only** as salted PBKDF2 hashes. Example row:

```
pbkdf2:sha256:600000$reIYsYwAcVMF85AF$d0069ac301f7172e3ff03e765771c769fb21017881a3943b1ffb5e17c03b124b
```

### Optional: least-privilege DB user

Instead of `root`, create a restricted user in phpMyAdmin:

```sql
CREATE USER 'nova_app'@'localhost' IDENTIFIED BY 'ChangeThis!234';
GRANT SELECT, INSERT, UPDATE, DELETE ON `LoginDB`.* TO 'nova_app'@'localhost';
FLUSH PRIVILEGES;
```

Then set `MYSQL_USER=nova_app` and `MYSQL_PASSWORD=ChangeThis!234` in `.env`.

---

## 🔌 API Reference

Base URL: `http://127.0.0.1:5000`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/login` | — | Validate credentials, issue JWT |
| `POST` | `/api/register` | — | Create a new account |
| `GET` | `/api/me` | JWT | Current user + session info |
| `POST` | `/api/logout` | JWT | Revoke token, clear cookie |
| `GET` | `/api/health` | — | API + database status |
| `GET` | `/` or `/login` | — | Login page |
| `GET` | `/congratulations` | Cookie | Protected success page |

### `POST /api/login`

**Request**
```json
{
  "username": "admin",
  "password": "Admin@123",
  "remember": false
}
```

**Success — `200 OK`**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "redirect": "/congratulations",
  "user": { "id": 1, "username": "admin", "email": "admin@novaconsole.test" }
}
```
Also sets an `httpOnly` `access_token` cookie.

**Failure — `401 Unauthorized`**
```json
{
  "success": false,
  "message": "Invalid username or password",
  "attempts_remaining": 4
}
```

| Status | Meaning |
|---|---|
| `400` | Missing username or password |
| `401` | Invalid credentials |
| `423` | Account temporarily locked |
| `429` | Rate limit exceeded (`retry_after` included) |
| `503` | Database unreachable |

### `POST /api/register`

**Request**
```json
{
  "username": "new_user",
  "email": "new@example.com",
  "password": "MyPass123"
}
```

**Success — `201 Created`**
```json
{ "success": true, "message": "Account created for 'new_user'. You can sign in now." }
```

**Validation failure — `400`**
```json
{
  "success": false,
  "message": "Please fix the highlighted fields",
  "field_errors": { "password": "Password must contain at least one number" }
}
```

**Conflict — `409`**
```json
{
  "success": false,
  "message": "That username is already taken",
  "field_errors": { "username": "Username already exists" }
}
```

### `GET /api/me`

Requires `Authorization: Bearer <token>` **or** the session cookie.

**Success — `200 OK`**
```json
{
  "success": true,
  "message": "Authenticated",
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@novaconsole.test",
    "last_login_at": "2026-11-27T10:32:11",
    "member_since": "2026-11-20"
  },
  "session": {
    "issued_at": "2026-11-27T10:32:11+00:00",
    "expires_at": "2026-11-27T11:32:11+00:00",
    "expires_in_seconds": 3599
  }
}
```

**Failure — `401`** — missing, expired, invalid, or revoked token.

### `POST /api/logout`

**Success — `200 OK`**
```json
{ "success": true, "message": "Logged out successfully", "redirect": "/?loggedout=1" }
```
The token's `jti` is added to the revocation blocklist and the cookie is deleted.

### `GET /api/health`

```json
{
  "success": true,
  "message": "API is running",
  "database": "connected",
  "time": "2026-11-27T10:32:11.123456+00:00"
}
```
Returns `503` with an error summary if MySQL is unreachable.

### Test with curl

```bash
curl -X POST http://127.0.0.1:5000/api/login \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"admin\",\"password\":\"Admin@123\"}"
```

---

## 🔄 How It Works

```
┌──────────────────┐   JSON over HTTP    ┌──────────────────┐   PyMySQL (%s)   ┌──────────────────┐
│     BROWSER      │ ──────────────────► │    FLASK API     │ ───────────────► │      MySQL       │
│  HTML/CSS/JS     │                     │     app.py       │                  │  LoginDB.Users   │
│                  │ ◄────────────────── │                  │ ◄─────────────── │                  │
└──────────────────┘  JSON + httpOnly    └──────────────────┘   row + hash     └──────────────────┘
                            JWT
```

**Step by step:**

1. **Frontend** (`login.js`) validates the form, then calls
   `fetch('/api/login', { method:'POST', headers:{'Content-Type':'application/json'}, credentials:'include', body: JSON.stringify({username, password, remember}) })`.
   Simultaneously the trace panel animates the pipeline stages.

2. **API** (`app.py`) applies the per-IP rate limiter, sanitizes input, and calls `database.py`.

3. **Database layer** runs a **parameterized** query:
   `SELECT Id, Username, PasswordHash, ... FROM Users WHERE Username = %s LIMIT 1`
   The username is bound as a *parameter*, never concatenated into SQL text.

4. **Verification** — `check_password_hash(stored_hash, supplied_password)` performs a constant-time comparison. Plain passwords are never stored, logged, or compared as text.

5. **On success** — failed-attempt counters reset, `LastLoginAt` updates, a JWT is signed (`sub`, `username`, `jti`, `iat`, `nbf`, `exp`), stored in an `httpOnly SameSite=Lax` cookie **and** returned in the JSON body.

6. **Frontend** reads `success`, plays the success transition, and navigates to `/congratulations`.
   **On failure** it renders the API message with the real HTTP status code and shakes the card.

7. **Protected page** — `/congratulations` is verified **server-side** (invalid/missing cookie → `302` to `/?error=auth`), then the page calls `GET /api/me` to render session details and start the expiry countdown.

8. **Logout** — `POST /api/logout` adds the token's `jti` to an in-memory blocklist and deletes the cookie. The same token can never be used again, even if someone copied it.

---

## 🔒 Security Notes

### Implemented
- ✅ PBKDF2-SHA256, 600,000 iterations, unique random salt per user
- ✅ Parameterized SQL everywhere (no string interpolation)
- ✅ JWT with expiry + server-side revocation blocklist
- ✅ `httpOnly` + `SameSite=Lax` cookie (JavaScript cannot read the token)
- ✅ Generic error messages — no user enumeration
- ✅ Constant-time hash comparison + dummy hash for unknown users
- ✅ Per-IP rate limiting and per-account lockout
- ✅ Security response headers
- ✅ Secrets isolated in `.env` (git-ignored)
- ✅ Input length caps + regex validation

### Required before production
- ⬜ **HTTPS everywhere** + `SESSION_COOKIE_SECURE=1`
- ⬜ **CSRF tokens** for cookie-based auth
- ⬜ **Persistent session store** (Redis) instead of the in-memory blocklist
- ⬜ **Argon2id / bcrypt** if you prefer a memory-hard KDF
- ⬜ **WSGI server** (Gunicorn / Waitress) behind a reverse proxy — never `app.run()`
- ⬜ **Content-Security-Policy** and **HSTS** headers
- ⬜ Email verification + password reset flow
- ⬜ Audit logging, monitoring, dependency scanning
- ⬜ Distributed rate limiting (in-memory limiter is per-process only)

> The in-memory rate limiter and token blocklist reset on server restart and don't share state across workers. That's fine for a single-process educational app, but not for production.

---

## 🧯 Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `ModuleNotFoundError: No module named 'pymysql'` | venv not active or deps not installed | `.\.venv\Scripts\activate.bat` then `python -m pip install -r requirements.txt` |
| `'python' is not recognized` | PATH not set | Reinstall Python with **"Add python.exe to PATH"** ticked |
| `running scripts is disabled on this system` | PowerShell execution policy | Use `.\.venv\Scripts\activate.bat` instead of `.ps1` |
| `503 Database unavailable` | MySQL not running | Start **MySQL** in XAMPP Control Panel |
| `Access denied for user 'root'@'localhost'` | Wrong DB password | Set the real password in `.env` → `MYSQL_PASSWORD=` |
| `Unknown database 'LoginDB'` | Schema not imported | Import `database.sql` in phpMyAdmin or run `python init_db.py` |
| `cryptography is required for sha256_password` | Missing MySQL 8 auth dependency | `python -m pip install cryptography` |
| MySQL won't start in XAMPP | Port 3306 taken by another MySQL | `services.msc` → stop `MySQL80` → retry |
| `Port 5000 available nahi hai` | Port busy (macOS AirPlay uses 5000) | Set `APP_PORT=5001` in `.env` |
| Always redirected to `/congratulations` | A valid cookie already exists | Click **Logout** first |
| Page loads unstyled | Static path issue | Confirm `static/css/auth.css` exists; hard-refresh with `Ctrl + F5` |
| Fonts look different | CDN blocked / offline | Fonts fall back to system UI — layout still works |
| Browser didn't auto-open | OS handler missing | Manually open `http://127.0.0.1:5000/` |
| Two browser tabs open | Old code without reloader guard | Use the latest `app.py` (has `WERKZEUG_RUN_MAIN` guard) |
| `423 Account locked` | 5 failed attempts | Wait 10 min, or in phpMyAdmin: `UPDATE Users SET FailedAttempts=0, LockedUntil=NULL WHERE Username='admin';` |

### Reset a locked account instantly

Run in the phpMyAdmin **SQL** tab:

```sql
UPDATE Users SET FailedAttempts = 0, LockedUntil = NULL WHERE Username = 'admin';
```

---

## 🚀 Pushing Your Own Changes

```bash
git add .
git status                    # verify .env and .venv are NOT listed
git commit -m "Describe your change"
git push
```

**Never commit:** `.env`, `.venv/`, `__pycache__/` — all three are already in `.gitignore`.

If `.env` was accidentally staged:

```bash
git rm --cached .env
git commit -m "Remove .env from tracking"
git push
```
Then **rotate `JWT_SECRET` and `SECRET_KEY` immediately**.

---

## 🗺️ Roadmap

- [ ] Email verification on registration
- [ ] Password reset via emailed token
- [ ] TOTP-based two-factor authentication
- [ ] Redis-backed sessions & distributed rate limiting
- [ ] Admin dashboard for user management
- [ ] OAuth (Google / GitHub) sign-in
- [ ] Docker Compose setup (Flask + MySQL)
- [ ] Unit & integration tests (pytest)
- [ ] CI pipeline (GitHub Actions)

---

## 📄 License

Released under the **MIT License** — free to use, modify, and learn from.

---

## 👤 Author

**Muhammad Tayyab**

- GitHub: [@tayyab38201](https://github.com/tayyab38201)
- Web Developer & Telecommunications Engineer

---

<div align="center">

**Built as a full-stack authentication assignment — Flask · MySQL · JWT**

If this helped you, consider leaving a ⭐

</div>
