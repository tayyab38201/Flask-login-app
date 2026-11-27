# ============================================================
# FILE: database.py
# MySQL access layer. Every query uses %s placeholders so user
# input can NEVER become part of the SQL text (injection-safe).
# ============================================================
import pymysql
from pymysql.cursors import DictCursor
from flask import g

from config import Config


def _connect():
    return pymysql.connect(
        host=Config.MYSQL_HOST,
        port=Config.MYSQL_PORT,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DB,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=True,
        connect_timeout=8,
    )


def get_db():
    """One connection per request, cached on flask.g."""
    if "db" not in g:
        g.db = _connect()
    else:
        g.db.ping(reconnect=True)  # survive idle timeouts
    return g.db


def close_db(_exc=None):
    conn = g.pop("db", None)
    if conn is not None:
        try:
            conn.close()
        except Exception:
            pass


def query(sql, params=None, one=False):
    """SELECT helper. `one=True` returns a single row or None."""
    with get_db().cursor() as cur:
        cur.execute(sql, params or ())
        rows = cur.fetchall()
    if one:
        return rows[0] if rows else None
    return rows


def execute(sql, params=None):
    """INSERT / UPDATE helper. Returns the last auto-increment id."""
    with get_db().cursor() as cur:
        cur.execute(sql, params or ())
        return cur.lastrowid