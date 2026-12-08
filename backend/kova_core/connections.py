"""Connections Hub backend: LinkedIn session, Direct SMTP/IMAP test, Composio OAuth plugin, and /mcp client configs."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import aiosmtplib
import httpx

from .db import DEFAULT_ALERTS_CONFIG, DEFAULT_ICP_CONFIG, get_conn, utc_now_iso
from .outreach import get_linkedin_policy
from .pipeline import audit_sender_dns


def _load_json_setting(conn, key: str, default: dict[str, Any]) -> dict[str, Any]:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    if not row:
        return dict(default)
    try:
        parsed = json.loads(row["value"])
        if isinstance(parsed, dict):
            return {**default, **parsed}
    except Exception:
        pass
    return dict(default)


def get_icp_config(kova_home: Path | str | None = None) -> dict[str, Any]:
    with get_conn(kova_home) as conn:
        return _load_json_setting(conn, "icp_config", DEFAULT_ICP_CONFIG)


def save_icp_config(kova_home: Path | str | None, patch: dict[str, Any]) -> dict[str, Any]:
    current = get_icp_config(kova_home)
    updated = {**current, **{k: v for k, v in patch.items() if v is not None}}
    with get_conn(kova_home) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('icp_config', ?)",
            (json.dumps(updated),),
        )
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (NULL, 'ICP_UPDATED', ?, ?)",
            (json.dumps({"roles": len(updated.get("target_roles", []))}), utc_now_iso()),
        )
        conn.commit()
    return updated


def get_alerts_config(kova_home: Path | str | None = None) -> dict[str, Any]:
    with get_conn(kova_home) as conn:
        return _load_json_setting(conn, "alerts_config", DEFAULT_ALERTS_CONFIG)


def save_alerts_config(kova_home: Path | str | None, patch: dict[str, Any]) -> dict[str, Any]:
    current = get_alerts_config(kova_home)
    updated = {**current, **{k: v for k, v in patch.items() if v is not None}}
    with get_conn(kova_home) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('alerts_config', ?)",
            (json.dumps(updated),),
        )
        conn.commit()
    return updated


def get_connections_status(kova_home: Path | str | None = None, base_url: str = "http://127.0.0.1:8420") -> dict[str, Any]:
    with get_conn(kova_home) as conn:
        rows = conn.execute("SELECT key, value FROM settings").fetchall()
        cfg = {r["key"]: r["value"] for r in rows}

    li = get_linkedin_policy(kova_home)
    mcp_endpoint = f"{base_url.rstrip('/')}/mcp"
    return {
        "linkedin": {
            "connected": cfg.get("linkedin_connected", "false") == "true",
            "account_label": cfg.get("linkedin_account_label", ""),
            **li,
        },
        "email": {
            "active_provider": "composio" if cfg.get("use_composio", "false") == "true" else "smtp",
            "smtp_configured": cfg.get("smtp_configured", "false") == "true",
            "smtp_host": cfg.get("smtp_host", ""),
            "smtp_username": cfg.get("smtp_username", ""),
            "composio_connected": cfg.get("composio_connected", "false") == "true",
            "composio_email": cfg.get("composio_email", ""),
        },
        "ai_assistants": {
            "mcp_endpoint": mcp_endpoint,
            "clients": [
                {
                    "id": "claude",
                    "name": "Claude Desktop",
                    "subtitle": "Local MCP integration",
                    "config_snippet": json.dumps({"mcpServers": {"kova": {"url": mcp_endpoint}}}, indent=2),
                },
                {
                    "id": "chatgpt",
                    "name": "ChatGPT / Codex",
                    "subtitle": "MCP & CLI bridge",
                    "config_snippet": f"codex mcp add kova --url {mcp_endpoint}",
                },
                {
                    "id": "gemini",
                    "name": "Gemini CLI",
                    "subtitle": "Google AI workstation host",
                    "config_snippet": json.dumps({"mcpServers": {"kova": {"httpUrl": mcp_endpoint}}}, indent=2),
                },
                {
                    "id": "cursor",
                    "name": "Cursor",
                    "subtitle": "IDE MCP bridge",
                    "config_snippet": json.dumps({"mcpServers": {"kova": {"url": mcp_endpoint}}}, indent=2),
                },
            ],
        },
    }


async def test_and_save_smtp_connection(
    kova_home: Path | str | None,
    host: str,
    port: int,
    username: str,
    password: str,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Verify SMTP Port 587 STARTTLS credentials and run Domain Shield SPF/DMARC check."""
    sender = username.strip()
    domain = sender.split("@", 1)[1] if "@" in sender else host.strip()
    dns_health: dict[str, Any]
    try:
        dns_health = audit_sender_dns(domain)
    except Exception as exc:
        dns_health = {"domain": domain, "spf_valid": False, "dmarc_valid": False, "mx_hosts": [], "status": f"WARN ({exc})"}

    if not dry_run:
        smtp = aiosmtplib.SMTP(hostname=host.strip(), port=int(port), start_tls=True, timeout=10)
        await smtp.connect()
        await smtp.login(sender, password)
        await smtp.quit()

    with get_conn(kova_home) as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('smtp_configured', 'true')")
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('use_composio', 'false')")
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('smtp_host', ?)", (host.strip(),))
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('smtp_username', ?)", (sender,))
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (NULL, 'EMAIL_CONNECTED', ?, ?)",
            (json.dumps({"provider": "smtp", "sender": sender}), utc_now_iso()),
        )
        conn.commit()

    return {"ok": True, "provider": "smtp", "sender": sender, "domain_shield": dns_health}


def configure_composio_oauth(
    kova_home: Path | str | None,
    api_key: str,
    connected_email: str,
    provider: str = "google",
) -> dict[str, Any]:
    """Configure Composio 1-click OAuth plugin (zero Google CASA verification)."""
    if not api_key.strip() or not connected_email.strip():
        raise ValueError("Composio API key and connected email address are required.")
    clean_email = connected_email.strip().lower()
    domain = clean_email.split("@", 1)[1] if "@" in clean_email else ""
    try:
        dns_health = audit_sender_dns(domain) if domain else {"status": "UNKNOWN"}
    except Exception:
        dns_health = {"status": "WARN (DNS lookup skipped)"}

    with get_conn(kova_home) as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('use_composio', 'true')")
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('composio_connected', 'true')")
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('composio_email', ?)", (clean_email,))
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (NULL, 'COMPOSIO_CONNECTED', ?, ?)",
            (json.dumps({"provider": provider, "email": clean_email}), utc_now_iso()),
        )
        conn.commit()
    return {
        "ok": True,
        "provider": "composio",
        "oauth_provider": provider,
        "connected_email": clean_email,
        "domain_shield": dns_health,
    }


async def connect_linkedin_session(
    kova_home: Path | str | None,
    account_label: str = "Connected Workstation Session",
    check_live: bool = False,
) -> dict[str, Any]:
    """Mark LinkedIn session connected or probe local LinkedIn MCP server health."""
    live_reachable = False
    if check_live:
        mcp_url = os.environ.get("KOVA_LINKEDIN_MCP_URL", "http://127.0.0.1:8080/mcp").strip()
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.post(
                    mcp_url,
                    json={"jsonrpc": "2.0", "id": "health", "method": "tools/list", "params": {}},
                )
                live_reachable = r.status_code == 200
        except Exception:
            live_reachable = False

    with get_conn(kova_home) as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('linkedin_connected', 'true')")
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('linkedin_account_label', ?)",
            (account_label.strip() or "Connected Session",),
        )
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (NULL, 'LINKEDIN_CONNECTED', ?, ?)",
            (json.dumps({"label": account_label, "live_reachable": live_reachable}), utc_now_iso()),
        )
        conn.commit()

    return {
        "ok": True,
        "connected": True,
        "account_label": account_label,
        "live_reachable": live_reachable,
        **get_linkedin_policy(kova_home),
    }
