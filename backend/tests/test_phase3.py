"""Phase 3 verification suite: LinkedIn Dual-Mode gate, Outbox/SMTP/IMAP state machine, FastAPI & /mcp."""

from __future__ import annotations

import asyncio
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from kova_core.db import get_conn, get_lead, init_db
from kova_core.main import app
from kova_core.outreach import (
    approve_draft,
    check_linkedin_action_allowed,
    get_linkedin_policy,
    poll_imap_replies_and_bounces,
    save_or_update_draft,
    send_email_smtp,
    set_linkedin_policy,
    trip_linkedin_breaker,
)


def test_linkedin_dual_mode_hard_block_and_breaker(tmp_path: Path) -> None:
    init_db(tmp_path)
    pol = get_linkedin_policy(tmp_path)
    assert pol["mode"] == "RESEARCH_ONLY"
    assert pol["daily_limit"] == 100

    # Read-only allowed in RESEARCH_ONLY
    r1 = check_linkedin_action_allowed(tmp_path, "get_person_profile", record_usage=True)
    assert r1["allowed"] is True
    assert r1["used_today"] == 1

    # Outreach HARD-BLOCKED in RESEARCH_ONLY
    r2 = check_linkedin_action_allowed(tmp_path, "connect_with_person", record_usage=True)
    assert r2["allowed"] is False
    assert "Hard-blocked" in r2["reason"]

    # Explicit toggle to OUTREACH_ENABLED unlocks connect_with_person
    set_linkedin_policy(tmp_path, mode="OUTREACH_ENABLED", preset="SAFE")
    r3 = check_linkedin_action_allowed(tmp_path, "connect_with_person", record_usage=True)
    assert r3["allowed"] is True
    assert r3["daily_limit"] == 30

    # 24h circuit breaker blocks everything until cleared
    trip_linkedin_breaker(tmp_path, "checkpoint_detected")
    r4 = check_linkedin_action_allowed(tmp_path, "get_person_profile", record_usage=False)
    assert r4["allowed"] is False
    assert "circuit breaker" in r4["reason"]


def test_outbox_smtp_drip_and_imap_reply_bounce_stop(tmp_path: Path) -> None:
    init_db(tmp_path, seed=True)
    lead_id = "kova_ld_20261207_0042"
    draft_id = "kova_dr_20261207_0042"

    smtp_cfg = {"host": "smtp.example.com", "port": 587, "username": "vinayak@thepilab.in", "password": "secret"}

    # Cannot send PENDING_HUMAN_APPROVAL draft
    with pytest.raises(PermissionError, match="unapproved"):
        asyncio.run(send_email_smtp(tmp_path, draft_id, smtp_cfg))

    approved = approve_draft(tmp_path, draft_id)
    assert approved["approval_status"] == "APPROVED"

    with patch("kova_core.outreach.aiosmtplib.send", new=AsyncMock(return_value=({}, "250 OK"))) as mock_send:
        sent = asyncio.run(send_email_smtp(tmp_path, draft_id, smtp_cfg))
        assert sent["sent"] is True
        mock_send.assert_awaited_once()
        sent_msg = mock_send.call_args.args[0]
        assert sent_msg["To"] == "david.morales@finstacksystems.com"
        assert sent_msg.get_content_type() == "text/plain"

    # Mock IMAP reply detection -> auto-stops lead stage to REPLIED
    fake_reply = SimpleNamespace(from_="david.morales@finstacksystems.com", subject="Re: Sprint backlog", text="Sure, Thursday works.")
    mock_box = MagicMock()
    mock_box.__enter__.return_value.fetch.return_value = [fake_reply]
    with patch("kova_core.outreach.MailBox") as mb_cls:
        mb_cls.return_value.login.return_value = mock_box
        poll_res = poll_imap_replies_and_bounces(
            tmp_path, {"host": "imap.example.com", "username": "vinayak@thepilab.in", "password": "secret"}
        )
        assert poll_res["replied_lead_ids"] == [lead_id]

    with get_conn(tmp_path) as conn:
        updated = get_lead(conn, lead_id)
        assert updated is not None
        assert updated["stage"] == "REPLIED"

    # Cannot queue follow-up draft after REPLIED auto-stop
    with pytest.raises(PermissionError, match="Auto-stopped"):
        save_or_update_draft(
            tmp_path,
            lead_id,
            "Follow up",
            "Following up on our earlier message about the React engineering sprint migration.",
        )

    # Mock IMAP Mailer-Daemon bounce detection -> BOUNCED auto-stop
    with get_conn(tmp_path) as conn:
        conn.execute("UPDATE leads SET stage = 'SENT' WHERE id = ?", (lead_id,))
        conn.commit()
    fake_bounce = SimpleNamespace(
        from_="mailer-daemon@googlemail.com",
        subject="Delivery Status Notification (Failure)",
        text="Address not found: david.morales@finstacksystems.com",
    )
    mock_box2 = MagicMock()
    mock_box2.__enter__.return_value.fetch.return_value = [fake_bounce]
    with patch("kova_core.outreach.MailBox") as mb_cls2:
        mb_cls2.return_value.login.return_value = mock_box2
        poll_bounce = poll_imap_replies_and_bounces(
            tmp_path, {"host": "imap.example.com", "username": "vinayak@thepilab.in", "password": "secret"}
        )
        assert poll_bounce["bounced_lead_ids"] == [lead_id]

    with get_conn(tmp_path) as conn:
        bounced_lead = get_lead(conn, lead_id)
        assert bounced_lead is not None
        assert bounced_lead["stage"] == "BOUNCED"


def test_fastapi_rest_and_mcp_endpoints(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KOVA_HOME", str(tmp_path))
    init_db(tmp_path, seed=True)
    client = TestClient(app)

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.json()["outbox_pending"] == 1

    leads = client.get("/api/leads")
    assert leads.status_code == 200
    assert leads.json()["count"] == 1

    # Humanizer check
    h = client.post("/api/humanizer/check", json={"subject": "Test", "body": "I hope this email finds you well. Quick synergy."})
    assert h.status_code == 200
    assert h.json()["passed"] is False

    # LinkedIn policy endpoint
    p = client.post("/api/settings/linkedin", json={"preset": "SALES_NAV"})
    assert p.status_code == 200
    assert p.json()["daily_limit"] == 250

    # CSV download
    csv_resp = client.get("/api/export.csv")
    assert csv_resp.status_code == 200
    assert "David Morales" in csv_resp.text

    # /mcp JSON-RPC tools/list & kova_get_lead
    tools_rpc = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
    assert tools_rpc.status_code == 200
    names = {t["name"] for t in tools_rpc.json()["result"]["tools"]}
    assert "kova_get_lead" in names

    lead_rpc = client.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": "kova_get_lead", "arguments": {"lead_id": "kova_ld_20261207_0042"}},
        },
    )
    assert lead_rpc.status_code == 200
    assert lead_rpc.json()["result"]["icp_score"] == 92
    assert lead_rpc.json()["result"]["contact"]["email"] == "david.morales@finstacksystems.com"
