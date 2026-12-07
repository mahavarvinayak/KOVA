"""Isolated ~/.kova/ runtime directory management and SQLite WAL CRM store."""

from __future__ import annotations

import csv
import io
import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

KOVA_SUBDIRS = (
    "runtimes/py313",
    "runtimes/py314",
    "bin",
    "profiles/linkedin",
    "profiles/web",
    "data",
    "backups",
)

DEFAULT_SETTINGS: dict[str, str] = {
    "linkedin_mode": "RESEARCH_ONLY",
    "limit_preset": "FREE_DEFAULT",
    "daily_profile_limit": "100",
    "smtp_daily_domain_cap": "25",
    "imap_poll_minutes": "15",
    "use_composio": "false",
}

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    tenure TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    linkedin_url TEXT NOT NULL DEFAULT '',
    recent_activity TEXT NOT NULL DEFAULT '',
    company_name TEXT NOT NULL DEFAULT '',
    company_domain TEXT NOT NULL DEFAULT '',
    company_size TEXT NOT NULL DEFAULT '',
    website_summary TEXT NOT NULL DEFAULT '',
    signal_source TEXT NOT NULL DEFAULT '',
    proof_hook TEXT NOT NULL DEFAULT '',
    osint_pattern TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    email_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
    is_catch_all INTEGER NOT NULL DEFAULT 0,
    verified_by TEXT NOT NULL DEFAULT '',
    sender_dns_health TEXT NOT NULL DEFAULT 'UNKNOWN',
    icp_score INTEGER NOT NULL DEFAULT 0,
    stage TEXT NOT NULL DEFAULT 'SIGNAL',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS drafts (
    id TEXT PRIMARY KEY,
    lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    channel TEXT NOT NULL DEFAULT 'EMAIL_AND_LINKEDIN',
    subject TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    human_score INTEGER NOT NULL DEFAULT 0,
    slop_flags TEXT NOT NULL DEFAULT '[]',
    approval_status TEXT NOT NULL DEFAULT 'PENDING_HUMAN_APPROVAL',
    approved_at TEXT,
    sent_at TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id TEXT,
    event_type TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def resolve_kova_home(kova_home: Path | str | None = None) -> Path:
    if kova_home is not None:
        return Path(kova_home).expanduser().resolve()
    env_home = os.environ.get("KOVA_HOME")
    if env_home:
        return Path(env_home).expanduser().resolve()
    return (Path.home() / ".kova").resolve()


def ensure_kova_dirs(kova_home: Path | str | None = None) -> Path:
    root = resolve_kova_home(kova_home)
    for rel in KOVA_SUBDIRS:
        (root / rel).mkdir(parents=True, exist_ok=True)
    return root


def get_conn(kova_home: Path | str | None = None) -> sqlite3.Connection:
    root = ensure_kova_dirs(kova_home)
    conn = sqlite3.connect(root / "data" / "kova.db", timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


def _seed_demo_lead(conn: sqlite3.Connection) -> None:
    count = conn.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
    if count > 0:
        return
    now = utc_now_iso()
    conn.execute(
        """
        INSERT INTO leads (
            id, full_name, title, tenure, location, linkedin_url, recent_activity,
            company_name, company_domain, company_size, website_summary,
            signal_source, proof_hook, osint_pattern,
            email, email_status, is_catch_all, verified_by, sender_dns_health,
            icp_score, stage, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "kova_ld_20261207_0042",
            "David Morales",
            "VP of Engineering",
            "1 yr 8 mos",
            "Austin, TX",
            "https://www.linkedin.com/in/david-morales-eng",
            "Posted 4d ago about migrating billing APIs from monolith to microservices",
            "FinStack Systems",
            "finstacksystems.com",
            "51-200",
            "Automated reconciliation platform for mid-market CFO teams (Series A)",
            "JobSpy (Indeed)",
            "2 Senior React + Python Engineer openings posted 3 days ago",
            "first.last@finstacksystems.com (confirmed via theHarvester P0 + Obscura)",
            "david.morales@finstacksystems.com",
            "VERIFIED",
            0,
            "reacher_smtp",
            "PASS (checkdmarc SPF + DMARC)",
            92,
            "DRAFT_READY",
            now,
            now,
        ),
    )
    conn.execute(
        """
        INSERT INTO drafts (
            id, lead_id, channel, subject, body, human_score, slop_flags, approval_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "kova_dr_20261207_0042",
            "kova_ld_20261207_0042",
            "EMAIL_AND_LINKEDIN",
            "Sprint backlog on the billing API migration",
            (
                "David — saw FinStack opened two Senior React/Python roles right after your post "
                "on moving billing off the monolith. Most Series A teams hit a 6-week hiring lag "
                "there; we plug in a vetted 2-person pod within 72 hours so the migration doesn't "
                "stall. Open to a 10-min walkthrough Thursday?"
            ),
            94,
            "[]",
            "PENDING_HUMAN_APPROVAL",
            now,
        ),
    )


def init_db(kova_home: Path | str | None = None, seed: bool = True) -> Path:
    root = ensure_kova_dirs(kova_home)
    with get_conn(root) as conn:
        conn.executescript(SCHEMA_SQL)
        for key, value in DEFAULT_SETTINGS.items():
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                (key, value),
            )
        if seed:
            _seed_demo_lead(conn)
        conn.commit()
    return root / "data" / "kova.db"


def get_lead(conn: sqlite3.Connection, lead_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
    if row is None:
        return None
    lead = dict(row)
    draft = conn.execute(
        "SELECT * FROM drafts WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1",
        (lead_id,),
    ).fetchone()
    lead["draft"] = dict(draft) if draft else None
    return lead


def list_leads(
    conn: sqlite3.Connection, stage: str | None = None, limit: int = 100
) -> list[dict[str, Any]]:
    if stage:
        rows = conn.execute(
            "SELECT * FROM leads WHERE stage = ? ORDER BY icp_score DESC, created_at DESC LIMIT ?",
            (stage, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM leads ORDER BY icp_score DESC, created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def to_mcp_payload(lead: dict[str, Any], draft: dict[str, Any] | None = None) -> dict[str, Any]:
    active_draft = draft if draft is not None else lead.get("draft")
    outreach_block: dict[str, Any] = {
        "channel": "EMAIL_AND_LINKEDIN",
        "human_score": "0/100 (NO_DRAFT)",
        "approval_status": "PENDING_HUMAN_APPROVAL",
    }
    if active_draft:
        flags = json.loads(active_draft.get("slop_flags") or "[]")
        score = int(active_draft.get("human_score", 0))
        status_label = "PASS" if len(flags) == 0 and score >= 75 else "NEEDS_EDIT"
        outreach_block = {
            "channel": active_draft["channel"],
            "human_score": f"{score}/100 ({status_label} - {len(flags)} slop triggers)",
            "approval_status": active_draft["approval_status"],
            "subject": active_draft["subject"],
            "body": active_draft["body"],
        }

    return {
        "lead_id": lead["id"],
        "icp_score": int(lead["icp_score"]),
        "stage": lead["stage"],
        "person": {
            "full_name": lead["full_name"],
            "title": lead["title"],
            "tenure": lead["tenure"],
            "linkedin_url": lead["linkedin_url"],
            "recent_activity": lead["recent_activity"],
        },
        "company": {
            "name": lead["company_name"],
            "domain": lead["company_domain"],
            "size": lead["company_size"],
            "website_summary": lead["website_summary"],
        },
        "buying_signal": {
            "source": lead["signal_source"],
            "proof_hook": lead["proof_hook"],
            "osint_pattern": lead["osint_pattern"],
        },
        "contact": {
            "email": lead["email"],
            "email_status": lead["email_status"],
            "is_catch_all": bool(lead["is_catch_all"]),
            "verified_by": lead["verified_by"],
            "sender_dns_health": lead["sender_dns_health"],
        },
        "outreach": outreach_block,
    }


def _csv_safe(value: Any) -> str:
    s = str(value if value is not None else "")
    return f"'{s}" if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


def export_leads_csv(conn: sqlite3.Connection, stage: str | None = None) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["Name", "Title & Company", "Email & Status", "ICP", "Buying Signal (Proof-Hook)", "Stage"]
    )
    for lead in list_leads(conn, stage=stage, limit=5000):
        title_co = f"{lead['title']} · {lead['company_name']}".strip(" ·")
        email_status = f"{lead['email']} ({lead['email_status']})" if lead["email"] else lead["email_status"]
        writer.writerow(
            [
                _csv_safe(lead["full_name"]),
                _csv_safe(title_co),
                _csv_safe(email_status),
                lead["icp_score"],
                _csv_safe(lead["proof_hook"]),
                _csv_safe(lead["stage"]),
            ]
        )
    return buf.getvalue()
