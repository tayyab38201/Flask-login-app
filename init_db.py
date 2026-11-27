# ============================================================
# FILE: init_db.py
# Optional: create LoginDB + Users + sample users from Python
# (alternative to importing database.sql in phpMyAdmin).
#
#   python init_db.py
# ============================================================
import pymysql
from werkzeug.security import generate_password_hash

from config import Config

SCHEMA = """
CREATE TABLE IF NOT EXISTS Users (
    Id             INT AUTO_INCREMENT PRIMARY KEY,
    Username       VARCHAR(50)  NOT NULL UNIQUE,
    Email          VARCHAR(120) DEFAULT NULL,
    PasswordHash   VARCHAR(255) NOT NULL,
    IsActive       TINYINT(1)   NOT NULL DEFAULT 1,
    FailedAttempts INT          NOT NULL DEFAULT 0,
    LockedUntil    DATETIME     DEFAULT NULL,
    LastLoginAt    DATETIME     DEFAULT NULL,
    CreatedAt      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_username (Username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

SAMPLE_USERS = [
    ("admin", "admin@novaconsole.test", "Admin@123"),
    ("john_doe", "john@novaconsole.test", "John@1234"),
]


def main():
    conn = pymysql.connect(
        host=Config.MYSQL_HOST,
        port=Config.MYSQL_PORT,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{Config.MYSQL_DB}` "
                f"CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
            cur.execute(f"USE `{Config.MYSQL_DB}`")
            cur.execute(SCHEMA)

            for username, email, password in SAMPLE_USERS:
                cur.execute("SELECT Id FROM Users WHERE Username = %s", (username,))
                if cur.fetchone():
                    print(f"  ~ '{username}' already exists — skipped")
                    continue
                cur.execute(
                    "INSERT INTO Users (Username, Email, PasswordHash) "
                    "VALUES (%s, %s, %s)",
                    (username, email, generate_password_hash(password)),
                )
                print(f"  + created '{username}' (password: {password})")
    finally:
        conn.close()

    print(f"\nDatabase '{Config.MYSQL_DB}' is ready. Refresh phpMyAdmin to see it.\n")


if __name__ == "__main__":
    main()