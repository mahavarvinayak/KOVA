"""LinkedIn Dual-Mode Pacer gate, Human Approval Outbox, and aiosmtplib/imap_tools email engine."""

from __future__ import annotations

import json
import random
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path
from typing import Any

import aiosmtplib
from imap_tools import AND, MailBox

from .db import get_conn, utc_now_iso
from .humanizer import detect_slop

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
OUTREACH_TOOLS = frozenset({"connect_with_person", "send_message"})


def _get_settings_map(conn) -> dict[str, str]:
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    return {r["key"]: r["value"] for r in rows}


def _count_events_since(conn, event_types: tuple[str, ...], hours: int = 24) -> int:
    since = (datetime.now(timezone.utc) - timedelta(hours=hours)).replace(microsecond=0).isoformat()
    placeholders = ",".join("?" for _ in event_types)
    row = conn.execute(
        f"SELECT COUNT(*) FROM events WHERE event_type IN ({placeholders}) AND created_at >= ?",
        (*event_types, since),
    ).fetchone()
    return int(row[0]) if row else 0


def get_linkedin_policy(kova_home: Path | str | None = None) -> dict[str, Any]:
    with get_conn(kova_home) as conn:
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
    """Enforce Dual-Mode hard lock, daily pacer limit, and 24h circuit breaker."""
    policy = get_linkedin_policy(kova_home)
    if policy["circuit_open"]:
        return {"allowed": False, "reason": f"24h circuit breaker active until {policy['paused_until']}", **policy}

    is_outreach = tool_name in OUTREACH_TOOLS
    is_read = tool_name in READ_ONLY_TOOLS
    if not (is_outreach or is_read):
        return {"allowed": False, "reason": f"Unknown LinkedIn tool '{tool_name}'", **policy}

    if is_outreach and policy["mode"] != "OUTREACH_ENABLED":
        return {
            "allowed": False,
            "reason": f"Hard-blocked in RESEARCH_ONLY mode; toggle OUTREACH_ENABLED to run {tool_name}.",
            **policy,
        }

    if policy["remaining_today"] <= 0:
        return {"allowed": False, "reason": f"Daily LinkedIn limit ({policy['daily_limit']}) reached.", **policy}

    if record_usage:
        ev_type = "LINKEDIN_OUTREACH" if is_outreach else "LINKEDIN_READ"
        with get_conn(kova_home) as conn:
            conn.execute(
                "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, ?, ?, ?)",
                (lead_id, ev_type, json.dumps({"tool": tool_name}), utc_now_iso()),
            )
            conn.commit()
        policy["used_today"] += 1
        policy["remaining_today"] = max(0, policy["remaining_today"] - 1)

    return {"allowed": True, "tool": tool_name, **policy}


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
) -> dict[str, Any]:
    """Send an APPROVED plain-text email over Port 587 STARTTLS respecting daily domain cap."""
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

        sender_email = str(smtp_cfg["username"]).strip()
        msg_id = f"<{uuid.uuid4().hex}@{sender_email.split('@')[-1]}>"
        msg = EmailMessage()
        msg["From"] = sender_email
        msg["To"] = lead["email"]
        msg["Subject"] = draft["subject"]
        msg["Message-ID"] = msg_id
        if smtp_cfg.get("in_reply_to"):
            msg["In-Reply-To"] = smtp_cfg["in_reply_to"]
            msg["References"] = smtp_cfg["in_reply_to"]
        # Plain-text only: zero tracking pixels or spammy HTML blobs.
        msg.set_content(draft["body"])

        await aiosmtplib.send(
            msg,
            hostname=str(smtp_cfg["host"]),
            port=int(smtp_cfg.get("port", 587)),
            start_tls=True,
            username=sender_email,
            password=str(smtp_cfg["password"]),
            timeout=15,
        )

        now = utc_now_iso()
        conn.execute(
            "UPDATE drafts SET approval_status = 'SENT', sent_at = ? WHERE id = ?",
            (now, draft_id),
        )
        conn.execute("UPDATE leads SET stage = 'SENT', updated_at = ? WHERE id = ?", (now, lead["id"]))
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, 'EMAIL_SENT', ?, ?)",
            (lead["id"], json.dumps({"draft_id": draft_id, "message_id": msg_id, "to": lead["email"]}), now),
        )
        conn.commit()
        return {"sent": True, "draft_id": draft_id, "lead_id": lead["id"], "message_id": msg_id, "sent_at": now}


def poll_imap_replies_and_bounces(kova_home: Path | str | None, imap_cfg: dict[str, Any]) -> dict[str, Any]:
    """Poll Port 993 IMAP unseen messages and auto-stop leads on reply or bounce."""
    replied: list[str] = []
    bounced: list[str] = []
    now = utc_now_iso()

    with get_conn(kova_home) as conn:
        sent_rows = conn.execute(
            "SELECT id, email FROM leads WHERE stage = 'SENT' AND email != ''"
        ).fetchall()
        email_to_lead = {r["email"].lower(): r["id"] for r in sent_rows}

    if not email_to_lead:
        return {"checked": 0, "replied_lead_ids": [], "bounced_lead_ids": []}

    checked = 0
    with MailBox(str(imap_cfg["host"]), port=int(imap_cfg.get("port", 993))).login(
        str(imap_cfg["username"]),
        str(imap_cfg["password"]),
        initial_folder=str(imap_cfg.get("folder", "INBOX")),
    ) as mailbox:
        for msg in mailbox.fetch(AND(seen=False), limit=50, mark_seen=False):
            checked += 1
            from_addr = (msg.from_ or "").lower()
            subj_body = f"{msg.subject or ''}\n{msg.text or ''}".lower()

            if from_addr in email_to_lead:
                replied.append(email_to_lead[from_addr])
                continue

            is_bounce = any(k in from_addr or k in subj_body for k in ("mailer-daemon", "postmaster", "undeliverable", "delivery status notification"))
            if is_bounce:
                for addr, lid in email_to_lead.items():
                    if addr in subj_body:
                        bounced.append(lid)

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
        "checked": checked,
        "replied_lead_ids": sorted(set(replied)),
        "bounced_lead_ids": sorted(set(bounced)),
    }
