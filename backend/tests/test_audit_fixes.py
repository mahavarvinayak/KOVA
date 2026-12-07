"""Regression tests for deep-audit security and state-preservation fixes."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from kova_core.db import export_leads_csv, get_conn, init_db
from kova_core.main import app
from kova_core.outreach import poll_imap_replies_and_bounces
from kova_core.pipeline import upsert_signal_lead


def test_csv_formula_injection_neutralized(tmp_path: Path) -> None:
    init_db(tmp_path, seed=False)
    upsert_signal_lead(
        tmp_path,
        {
            "full_name": "=CMD|'/C calc'!A0",
            "title": "+1234",
            "company_name": "@malicious",
            "proof_hook": "-evil_formula",
            "email": "safe@example.com",
            "email_status": "MX_SYNTAX_ONLY",
        },
    )
    with get_conn(tmp_path) as conn:
        csv_out = export_leads_csv(conn)
    assert "'=CMD" in csv_out
    assert "'-evil_formula" in csv_out


def test_enrich_preserves_draft_ready_and_replied_stage(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KOVA_HOME", str(tmp_path))
    init_db(tmp_path, seed=True)
    client = TestClient(app)

    with (
        patch("kova_core.main.enrich_company", return_value={"ok": True, "summary": "Updated summary", "emails_found": []}),
        patch("kova_core.main.run_theharvester_p0", return_value={"available": False, "emails": []}),
        patch(
            "kova_core.main.verify_email_honest",
            return_value={"email": "david.morales@finstacksystems.com", "email_status": "MX_SYNTAX_ONLY", "verified_by": "dns_mx_port25_blocked"},
        ),
    ):
        resp = client.post("/api/leads/kova_ld_20261207_0042/enrich")
        assert resp.status_code == 200

    lead = client.get("/api/leads/kova_ld_20261207_0042").json()["lead"]
    # Stage must remain DRAFT_READY (never downgraded to ENRICHED)
    assert lead["stage"] == "DRAFT_READY"


def test_cors_blocks_arbitrary_external_origin(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KOVA_HOME", str(tmp_path))
    init_db(tmp_path, seed=True)
    client = TestClient(app)
    res = client.options(
        "/api/health",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
    )
    assert res.headers.get("access-control-allow-origin") != "*"
    assert res.headers.get("access-control-allow-origin") != "https://evil.example"


def test_imap_poll_uses_mark_seen_false(tmp_path: Path) -> None:
    init_db(tmp_path, seed=True)
    with get_conn(tmp_path) as conn:
        conn.execute("UPDATE leads SET stage = 'SENT' WHERE id = 'kova_ld_20261207_0042'")
        conn.commit()

    mock_box = MagicMock()
    mock_box.__enter__.return_value.fetch.return_value = []
    with patch("kova_core.outreach.MailBox") as mb_cls:
        mb_cls.return_value.login.return_value = mock_box
        poll_imap_replies_and_bounces(
            tmp_path, {"host": "imap.example.com", "username": "u@example.com", "password": "pw"}
        )
        kwargs = mock_box.__enter__.return_value.fetch.call_args.kwargs
        assert kwargs.get("mark_seen") is False
