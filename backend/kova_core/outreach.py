"""LinkedIn Dual-Mode Pacer gate, real LinkedIn MCP bridge, Human Approval Outbox, and aiosmtplib/imap_tools email engine."""

from __future__ import annotations

import json
import os
import random
import re
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import parseaddr
from pathlib import Path
from typing import Any

import aiosmtplib
import httpx
from imap_tools import AND, MailBox

from .db import ensure_kova_dirs, get_conn, utc_now_iso
from .humanizer import detect_slop, sanitize_untrusted_text

LINKEDIN_PRESETS: dict[str, int] = {
    "SAFE": 30,
    "FREE_DEFAULT": 100,
    "SALES_NAV": 250,
    "RECRUITER_MAX": 500,
}

READ_ONLY_TOOLS = frozenset(
    {
        "get_person_profile",
        "get_company_profile",
        "search_people",
        "get_company_employees",
        "get_company_posts",
    }
)
OUTREACH_TOOLS = frozenset({"connect_with_person", "send_message", "reply_to_conversation"})
ANOMALY_MARKERS = ("captcha", "checkpoint", "429", "challenge", "session expired", "unauthorized")


def _get_settings_map(conn: sqlite3.Connection) -> dict[str, str]:
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    return {r["key"]: r["value"] for r in rows}


def _count_events_since(conn: sqlite3.Connection, event_types: tuple[str, ...], hours: int = 24) -> int:
    since = (datetime.now(timezone.utc) - timedelta(hours=hours)).replace(microsecond=0).isoformat()
    placeholders = ",".join("?" for _ in event_types)
    row = conn.execute(
        f"SELECT COUNT(*) FROM events WHERE event_type IN ({placeholders}) AND created_at >= ?",
        (*event_types, since),
    ).fetchone()
    return int(row[0]) if row else 0


def _policy_from_conn(conn: sqlite3.Connection) -> dict[str, Any]:
    cfg = _get_settings_map(conn)
    mode = cfg.get("linkedin_mode", "RESEARCH_ONLY")
    preset = cfg.get("limit_preset", "FREE_DEFAULT")
    daily_limit = int(cfg.get("daily_profile_limit", "100"))
    paused_until = cfg.get("linkedin_paused_until", "")
    used_today = _count_events_since(conn, ("LINKEDIN_READ", "LINKEDIN_OUTREACH"), hours=24)

    circuit_open = False
    if paused_until:
        try:
            circuit_open = datetime.now(timezone.utc) < datetime.fromisoformat(paused_until)
        except ValueError:
            circuit_open = False

    risk_warning = None
    if daily_limit > 60 and preset in {"FREE_DEFAULT", "CUSTOM"}:
        risk_warning = (
            f"Daily cap ({daily_limit}/day) exceeds conservative free-account threshold (~30-60/day); "
            "24h circuit breaker remains armed."
        )

    return {
        "mode": mode,
        "preset": preset,
        "daily_limit": daily_limit,
        "used_today": used_today,
        "remaining_today": max(0, daily_limit - used_today),
        "circuit_open": circuit_open,
        "paused_until": paused_until or None,
        "risk_warning": risk_warning,
    }


def get_linkedin_policy(kova_home: Path | str | None = None) -> dict[str, Any]:
    with get_conn(kova_home) as conn:
        return _policy_from_conn(conn)


def set_linkedin_policy(
    kova_home: Path | str | None = None,
    mode: str | None = None,
    preset: str | None = None,
    custom_limit: int | None = None,
    clear_breaker: bool = False,
) -> dict[str, Any]:
    with get_conn(kova_home) as conn:
        now = utc_now_iso()
        if mode is not None:
            if mode not in {"RESEARCH_ONLY", "OUTREACH_ENABLED"}:
                raise ValueError("linkedin_mode must be RESEARCH_ONLY or OUTREACH_ENABLED.")
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('linkedin_mode', ?)", (mode,))
        if preset is not None:
            if preset not in (*LINKEDIN_PRESETS.keys(), "CUSTOM"):
                raise ValueError(f"Unsupported preset: {preset}")
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('limit_preset', ?)", (preset,))
            if preset in LINKEDIN_PRESETS and custom_limit is None:
                conn.execute(
                    "INSERT OR REPLACE INTO settings (key, value) VALUES ('daily_profile_limit', ?)",
                    (str(LINKEDIN_PRESETS[preset]),),
                )
        if custom_limit is not None:
            if not (1 <= int(custom_limit) <= 500):
                raise ValueError("daily_profile_limit must be between 1 and 500.")
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('daily_profile_limit', ?)",
                (str(int(custom_limit)),),
            )
            if preset is None:
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('limit_preset', 'CUSTOM')")
        if clear_breaker:
            conn.execute("DELETE FROM settings WHERE key = 'linkedin_paused_until'")
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (NULL, 'LINKEDIN_POLICY_UPDATED', ?, ?)",
            (json.dumps({"mode": mode, "preset": preset, "custom_limit": custom_limit}), now),
        )
        conn.commit()
    return get_linkedin_policy(kova_home)


def trip_linkedin_breaker(kova_home: Path | str | None = None, reason: str = "anomaly_or_checkpoint") -> str:
    paused_until = (datetime.now(timezone.utc) + timedelta(hours=24)).replace(microsecond=0).isoformat()
    with get_conn(kova_home) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('linkedin_paused_until', ?)",
            (paused_until,),
        )
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (NULL, 'LINKEDIN_CIRCUIT_TRIPPED', ?, ?)",
            (json.dumps({"reason": reason, "paused_until": paused_until}), utc_now_iso()),
        )
        conn.commit()
    return paused_until


def check_linkedin_action_allowed(
    kova_home: Path | str | None,
    tool_name: str,
    lead_id: str | None = None,
    record_usage: bool = True,
) -> dict[str, Any]:
    """Atomically enforce Dual-Mode hard lock, daily pacer limit, and 24h circuit breaker using BEGIN IMMEDIATE."""
    root = ensure_kova_dirs(kova_home)
    conn = sqlite3.connect(root / "data" / "kova.db", timeout=15.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA busy_timeout=10000;")
        conn.execute("BEGIN IMMEDIATE")
        policy = _policy_from_conn(conn)

        if policy["circuit_open"]:
            conn.execute("ROLLBACK")
            return {"allowed": False, "reason": f"24h circuit breaker active until {policy['paused_until']}", **policy}

        is_outreach = tool_name in OUTREACH_TOOLS
        is_read = tool_name in READ_ONLY_TOOLS
        if not (is_outreach or is_read):
            conn.execute("ROLLBACK")
            return {"allowed": False, "reason": f"Unknown LinkedIn tool '{tool_name}'", **policy}

        if is_outreach and policy["mode"] != "OUTREACH_ENABLED":
            conn.execute("ROLLBACK")
            return {
                "allowed": False,
                "reason": f"Hard-blocked in RESEARCH_ONLY mode; toggle OUTREACH_ENABLED to run {tool_name}.",
                **policy,
            }

        if policy["remaining_today"] <= 0:
            conn.execute("ROLLBACK")
            return {"allowed": False, "reason": f"Daily LinkedIn limit ({policy['daily_limit']}) reached.", **policy}

        if record_usage:
            ev_type = "LINKEDIN_OUTREACH" if is_outreach else "LINKEDIN_READ"
            conn.execute(
                "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, ?, ?, ?)",
                (lead_id, ev_type, json.dumps({"tool": tool_name}), utc_now_iso()),
            )
            policy["used_today"] += 1
            policy["remaining_today"] = max(0, policy["remaining_today"] - 1)

        conn.execute("COMMIT")
        return {"allowed": True, "tool": tool_name, **policy}
    except Exception:
        try:
            conn.execute("ROLLBACK")
        except Exception:
            pass
        raise
    finally:
        conn.close()


async def call_linkedin_mcp_tool(
    kova_home: Path | str | None,
    tool_name: str,
    arguments: dict[str, Any],
    lead_id: str | None = None,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Execute a live tool call against stickerdaniel/linkedin-mcp-server behind atomic Dual-Mode guard."""
    gate = check_linkedin_action_allowed(kova_home, tool_name, lead_id=lead_id, record_usage=not dry_run)
    if not gate["allowed"]:
        raise PermissionError(gate["reason"])
    if dry_run:
        return {"ok": True, "dry_run": True, "tool": tool_name, "policy": gate}

    mcp_url = os.environ.get("KOVA_LINKEDIN_MCP_URL", "http://127.0.0.1:8080/mcp").strip()
    token = os.environ.get("KOVA_LINKEDIN_MCP_TOKEN", "").strip()
    headers = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    payload = {
        "jsonrpc": "2.0",
        "id": uuid.uuid4().hex[:8],
        "method": "tools/call",
        "params": {"name": tool_name, "arguments": arguments},
    }
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(mcp_url, json=payload, headers=headers)
            if resp.status_code == 429:
                trip_linkedin_breaker(kova_home, reason="http_429_rate_limit")
                raise RuntimeError("HTTP 429 from LinkedIn MCP; 24h circuit breaker tripped.")
            resp.raise_for_status()
            data = resp.json()
            raw_str = json.dumps(data)
            if any(m in raw_str.lower() for m in ANOMALY_MARKERS):
                trip_linkedin_breaker(kova_home, reason=f"anomaly_in_{tool_name}")
                raise RuntimeError("LinkedIn checkpoint/captcha detected; 24h circuit breaker tripped.")
            sanitized = sanitize_untrusted_text(raw_str, max_chars=4000)
            return {"ok": True, "tool": tool_name, "data": data, "sanitized": sanitized, "policy": gate}
    except Exception as exc:
        if any(m in str(exc).lower() for m in ANOMALY_MARKERS):
            trip_linkedin_breaker(kova_home, reason=str(exc)[:120])
        raise


def save_or_update_draft(
    kova_home: Path | str | None,
    lead_id: str,
    subject: str,
    body: str,
    channel: str = "EMAIL_AND_LINKEDIN",
) -> dict[str, Any]:
    """Run anti-slop scoring and store draft as PENDING_HUMAN_APPROVAL."""
    slop = detect_slop(body, subject)
    now = utc_now_iso()
    draft_id = f"kova_dr_{uuid.uuid4().hex[:12]}"
    with get_conn(kova_home) as conn:
        lead_row = conn.execute("SELECT id, stage FROM leads WHERE id = ?", (lead_id,)).fetchone()
        if not lead_row:
            raise ValueError(f"Lead '{lead_id}' not found.")
        if lead_row["stage"] in {"REPLIED", "BOUNCED"}:
            raise PermissionError(f"Auto-stopped: lead already marked {lead_row['stage']}.")
        conn.execute(
            """
            INSERT INTO drafts (id, lead_id, channel, subject, body, human_score, slop_flags, approval_status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING_HUMAN_APPROVAL', ?)
            """,
            (draft_id, lead_id, channel, subject.strip(), body.strip(), slop["human_score"], json.dumps(slop["slop_flags"]), now),
        )
        conn.execute("UPDATE leads SET stage = 'DRAFT_READY', updated_at = ? WHERE id = ?", (now, lead_id))
        conn.commit()
    return {"id": draft_id, "lead_id": lead_id, "approval_status": "PENDING_HUMAN_APPROVAL", **slop}


def approve_draft(kova_home: Path | str | None, draft_id: str) -> dict[str, Any]:
    now = utc_now_iso()
    with get_conn(kova_home) as conn:
        row = conn.execute(
            """
            SELECT d.*, l.stage as lead_stage
            FROM drafts d JOIN leads l ON l.id = d.lead_id
            WHERE d.id = ?
            """,
            (draft_id,),
        ).fetchone()
        if not row:
            raise ValueError(f"Draft '{draft_id}' not found.")
        if row["approval_status"] == "SENT":
            raise PermissionError("Draft was already SENT; cannot re-approve or double-send.")
        if row["lead_stage"] in {"REPLIED", "BOUNCED"}:
            raise PermissionError(f"Auto-stopped: lead already marked {row['lead_stage']}.")
        if int(row["human_score"]) < 60:
            raise ValueError("Draft failed anti-slop threshold (<60); humanize or edit before approving.")
        conn.execute(
            "UPDATE drafts SET approval_status = 'APPROVED', approved_at = ? WHERE id = ?",
            (now, draft_id),
        )
        conn.execute("UPDATE leads SET stage = 'APPROVED', updated_at = ? WHERE id = ?", (now, row["lead_id"]))
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, 'OUTBOX_APPROVED', ?, ?)",
            (row["lead_id"], json.dumps({"draft_id": draft_id}), now),
        )
        conn.commit()
        return {"draft_id": draft_id, "lead_id": row["lead_id"], "approval_status": "APPROVED", "approved_at": now}


def compute_drip_delay_seconds(min_minutes: int = 4, max_minutes: int = 12) -> int:
    return random.randint(min_minutes * 60, max_minutes * 60)


async def send_email_smtp(
    kova_home: Path | str | None,
    draft_id: str,
    smtp_cfg: dict[str, Any],
    enforce_drip: bool = False,
) -> dict[str, Any]:
    """Send an APPROVED plain-text email over Port 587 STARTTLS respecting daily domain cap & drip window."""
    # Phase 1: Validate & reserve inside a short SQLite transaction (never hold DB lock across network I/O)
    with get_conn(kova_home) as conn:
        draft = conn.execute("SELECT * FROM drafts WHERE id = ?", (draft_id,)).fetchone()
        if not draft:
            raise ValueError(f"Draft '{draft_id}' not found.")
        if draft["approval_status"] != "APPROVED":
            raise PermissionError("Cannot send unapproved draft; human approval in Outbox required.")
        lead = conn.execute("SELECT * FROM leads WHERE id = ?", (draft["lead_id"],)).fetchone()
        if not lead or not lead["email"]:
            raise ValueError("Target lead missing verified destination email.")
        if lead["stage"] in {"REPLIED", "BOUNCED"}:
            raise PermissionError(f"Auto-stopped: lead already marked {lead['stage']}.")

        cfg = _get_settings_map(conn)
        cap = int(cfg.get("smtp_daily_domain_cap", "25"))
        sent_today = _count_events_since(conn, ("EMAIL_SENT",), hours=24)
        if sent_today >= cap:
            raise RuntimeError(f"Daily SMTP domain cap ({cap}) reached.")

        if enforce_drip and cfg.get("smtp_next_drip_after"):
            try:
                next_allowed = datetime.fromisoformat(cfg["smtp_next_drip_after"])
                if datetime.now(timezone.utc) < next_allowed:
                    raise RuntimeError(f"Human-paced drip window active until {cfg['smtp_next_drip_after']}.")
            except ValueError:
                pass

        dest_email = lead["email"]
        lead_id = lead["id"]
        subject = draft["subject"]
        body = draft["body"]

    # Phase 2: Send email over network with zero SQLite locks held
    sender_email = str(smtp_cfg["username"]).strip()
    msg_id = f"<{uuid.uuid4().hex}@{sender_email.split('@')[-1]}>"
    msg = EmailMessage()
    msg["From"] = sender_email
    msg["To"] = dest_email
    msg["Subject"] = subject
    msg["Message-ID"] = msg_id
    if smtp_cfg.get("in_reply_to"):
        msg["In-Reply-To"] = smtp_cfg["in_reply_to"]
        msg["References"] = smtp_cfg["in_reply_to"]
    msg.set_content(body)

    await aiosmtplib.send(
        msg,
        hostname=str(smtp_cfg["host"]),
        port=int(smtp_cfg.get("port", 587)),
        start_tls=True,
        username=sender_email,
        password=str(smtp_cfg["password"]),
        timeout=15,
    )

    # Phase 3: Commit SENT state & schedule next human-paced drip window
    now_dt = datetime.now(timezone.utc).replace(microsecond=0)
    now = now_dt.isoformat()
    drip_sec = compute_drip_delay_seconds()
    next_drip_iso = (now_dt + timedelta(seconds=drip_sec)).isoformat()
    with get_conn(kova_home) as conn:
        conn.execute(
            "UPDATE drafts SET approval_status = 'SENT', sent_at = ? WHERE id = ?",
            (now, draft_id),
        )
        conn.execute("UPDATE leads SET stage = 'SENT', updated_at = ? WHERE id = ?", (now, lead_id))
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('smtp_next_drip_after', ?)",
            (next_drip_iso,),
        )
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, 'EMAIL_SENT', ?, ?)",
            (lead_id, json.dumps({"draft_id": draft_id, "message_id": msg_id, "to": dest_email, "next_drip_sec": drip_sec}), now),
        )
        conn.commit()
    return {
        "sent": True,
        "draft_id": draft_id,
        "lead_id": lead_id,
        "message_id": msg_id,
        "sent_at": now,
        "next_drip_delay_seconds": drip_sec,
        "next_drip_after": next_drip_iso,
    }


def poll_imap_replies_and_bounces(kova_home: Path | str | None, imap_cfg: dict[str, Any]) -> dict[str, Any]:
    """Poll Port 993 IMAP unseen messages and auto-stop leads on reply or exact-boundary bounce."""
    replied: list[str] = []
    bounced: list[str] = []
    now = utc_now_iso()

    with get_conn(kova_home) as conn:
        sent_rows = conn.execute(
            "SELECT id, email FROM leads WHERE stage = 'SENT' AND email != ''"
        ).fetchall()
        email_to_lead = {r["email"].lower(): r["id"] for r in sent_rows}

    if not email_to_lead:
        return {"ok": True, "checked": 0, "replied_lead_ids": [], "bounced_lead_ids": []}

    checked = 0
    try:
        with MailBox(str(imap_cfg["host"]), port=int(imap_cfg.get("port", 993))).login(
            str(imap_cfg["username"]),
            str(imap_cfg["password"]),
            initial_folder=str(imap_cfg.get("folder", "INBOX")),
        ) as mailbox:
            for msg in mailbox.fetch(AND(seen=False), limit=50, mark_seen=False):
                checked += 1
                raw_from = (msg.from_ or "").strip()
                parsed_from = (parseaddr(raw_from)[1] or raw_from).lower()
                subj_body = f"{msg.subject or ''}\n{msg.text or ''}".lower()

                if parsed_from in email_to_lead:
                    replied.append(email_to_lead[parsed_from])
                    continue

                is_bounce = any(
                    k in parsed_from or k in subj_body
                    for k in ("mailer-daemon", "postmaster", "undeliverable", "delivery status notification")
                )
                if is_bounce:
                    for addr, lid in email_to_lead.items():
                        pat = rf"(?<![a-zA-Z0-9._%+\-]){re.escape(addr)}(?![a-zA-Z0-9._%+\-])"
                        if re.search(pat, subj_body):
                            bounced.append(lid)
    except Exception as exc:
        return {
            "ok": False,
            "error": str(exc),
            "checked": checked,
            "replied_lead_ids": [],
            "bounced_lead_ids": [],
        }

    if replied or bounced:
        with get_conn(kova_home) as conn:
            for lid in set(replied):
                conn.execute("UPDATE leads SET stage = 'REPLIED', updated_at = ? WHERE id = ?", (now, lid))
                conn.execute(
                    "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, 'AUTO_STOP_TRIGGERED', ?, ?)",
                    (lid, json.dumps({"reason": "IMAP_REPLY_DETECTED"}), now),
                )
            for lid in set(bounced):
                conn.execute("UPDATE leads SET stage = 'BOUNCED', updated_at = ? WHERE id = ?", (now, lid))
                conn.execute(
                    "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, 'AUTO_STOP_TRIGGERED', ?, ?)",
                    (lid, json.dumps({"reason": "IMAP_BOUNCE_DETECTED"}), now),
                )
            conn.commit()

    return {
        "ok": True,
        "checked": checked,
        "replied_lead_ids": sorted(set(replied)),
        "bounced_lead_ids": sorted(set(bounced)),
    }
