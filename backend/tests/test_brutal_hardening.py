"""Brutal adversarial, concurrency, security, and MCP spec hardening tests for KOVA."""

from __future__ import annotations

import asyncio
import concurrent.futures
import json
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from kova_core import db, humanizer, ops, outreach, pipeline
from kova_core.main import MCP_TOOLS, app


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("KOVA_HOME", str(tmp_path))
    monkeypatch.delenv("KOVA_API_TOKEN", raising=False)
    monkeypatch.delenv("KOVA_ENFORCE_LICENSE", raising=False)
    db.init_db(tmp_path, seed=True)
    return tmp_path


def test_upsert_persists_all_enriched_fields(isolated_env: Path):
    lid = pipeline.upsert_signal_lead(
        isolated_env,
        {
            "id": "lead_catchall_test",
            "full_name": "Alice Doe",
            "company_domain": "acme.com",
            "email": "alice@acme.com",
            "is_catch_all": False,
            "osint_pattern": "old",
        },
    )
    pipeline.upsert_signal_lead(
        isolated_env,
        {
            "id": lid,
            "full_name": "Alice Doe",
            "company_domain": "acme.com",
            "email": "alice@acme.com",
            "is_catch_all": True,
            "osint_pattern": "first.last@acme.com",
            "sender_dns_health": "PASS",
            "tenure": "2 yrs",
        },
    )
    with db.get_conn(isolated_env) as conn:
        row = db.get_lead(conn, lid)
    assert row is not None
    assert bool(row["is_catch_all"]) is True
    assert row["osint_pattern"] == "first.last@acme.com"
    assert row["sender_dns_health"] == "PASS"
    assert row["tenure"] == "2 yrs"


def test_csv_import_deduplicates_identical_leads(isolated_env: Path):
    csv_data = "full_name,company_name,email\nBob Smith,Beta Inc,bob@beta.io\n"
    r1 = pipeline.import_csv_leads(isolated_env, csv_data)
    r2 = pipeline.import_csv_leads(isolated_env, csv_data)
    assert r1["imported_count"] == 1
    assert r2["imported_count"] == 0
    assert r2["updated_count"] == 1
    with db.get_conn(isolated_env) as conn:
        cnt = conn.execute("SELECT COUNT(*) FROM leads WHERE email = 'bob@beta.io'").fetchone()[0]
    assert cnt == 1


def test_prevent_reapprove_already_sent_draft(isolated_env: Path):
    dr = outreach.save_or_update_draft(
        isolated_env,
        "kova_ld_20261207_0042",
        "Quick question",
        "Saw FinStack hiring React engineers this week; open to a 10-min chat Thursday?",
    )
    outreach.approve_draft(isolated_env, dr["id"])
    with db.get_conn(isolated_env) as conn:
        conn.execute("UPDATE drafts SET approval_status = 'SENT' WHERE id = ?", (dr["id"],))
        conn.execute("UPDATE leads SET stage = 'SENT' WHERE id = 'kova_ld_20261207_0042'")
        conn.commit()
    with pytest.raises(PermissionError, match="already SENT"):
        outreach.approve_draft(isolated_env, dr["id"])


def test_linkedin_cap_atomic_under_10_concurrent_threads(isolated_env: Path):
    outreach.set_linkedin_policy(isolated_env, mode="RESEARCH_ONLY", custom_limit=3)

    def hit_pacer(_):
        return outreach.check_linkedin_action_allowed(
            isolated_env, "get_person_profile", lead_id="kova_ld_20261207_0042", record_usage=True
        )["allowed"]

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        allowed_list = list(ex.map(hit_pacer, range(10)))
    assert sum(1 for x in allowed_list if x) == 3


def test_ssrf_and_argument_injection_blocked(isolated_env: Path):
    for bad in ("127.0.0.1:8420", "169.254.169.254", "localhost", "-o /tmp/evil.txt", "--help", ""):
        res = pipeline.enrich_company(bad, isolated_env)
        assert res["ok"] is False
        assert res["engine"] == "blocked"
        osint = pipeline.run_theharvester_p0(bad, isolated_env)
        assert osint["status"] == "INVALID_DOMAIN"


def test_obscura_cli_uses_fetch_subcommand(isolated_env: Path):
    fake_bin = isolated_env / "bin" / "obscura"
    fake_bin.write_text("#!/bin/sh\necho ok\n")
    mock_proc = MagicMock(returncode=0, stdout="<h1>Acme Corp</h1> contact@acme.com")
    with patch("kova_core.pipeline.subprocess.run", return_value=mock_proc) as mrun:
        res = pipeline.enrich_company("acme.com", isolated_env)
    assert res["ok"] is True
    assert res["engine"] == "obscura_bin"
    called_cmd = mrun.call_args[0][0]
    assert called_cmd[1] == "fetch"
    assert "--stealth" in called_cmd
    assert "--dump" in called_cmd


def test_humanizer_blocks_zero_width_and_cleans_openers():
    zw = humanizer.detect_slop("We bring sy\u200bnergy and game-\u200bchanger results to your engineering team today.")
    assert zw["passed"] is False
    assert "zero_width_obfuscation" in zw["slop_flags"]
    assert "cliche:synergy" in zw["slop_flags"]

    hum = humanizer.humanize_draft("Hi", "Hope this finds you well. We help Series A teams ship billing APIs faster.")
    assert hum["passed"] is True
    assert "cliche:hope this finds you well" not in hum["slop_flags"]


def test_mcp_2024_11_05_spec_and_fuzz_safety(isolated_env: Path):
    client = TestClient(app, raise_server_exceptions=False)
    assert all("inputSchema" in t for t in MCP_TOOLS)

    r_list = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "kova_list_leads", "arguments": {}}})
    assert r_list.status_code == 200
    body = r_list.json()["result"]
    assert isinstance(body["content"], list) and body["content"][0]["type"] == "text"

    # Fuzz invalid types — must NEVER return HTTP 500
    r_bad = client.post("/mcp", json={"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "kova_list_leads", "arguments": {"limit": "not_an_int"}}})
    assert r_bad.status_code == 200
    assert r_bad.json()["error"]["code"] == -32602

    r_dns = client.post("/api/dns/audit", json={"domain": ""})
    assert r_dns.status_code == 400

    r_imap = client.post("/api/imap/poll", json={"host": "127.0.0.1", "port": 1, "username": "a@b.com", "password": "x"})
    assert r_imap.status_code == 200


def test_bearer_auth_license_gate_and_dynamic_cors(isolated_env: Path, monkeypatch: pytest.MonkeyPatch):
    client = TestClient(app, raise_server_exceptions=False)

    # Dynamic localhost port CORS allowed, external blocked
    r_dyn = client.options("/api/health", headers={"Origin": "http://127.0.0.1:54321", "Access-Control-Request-Method": "GET"})
    assert r_dyn.headers.get("access-control-allow-origin") == "http://127.0.0.1:54321"
    r_ext = client.options("/api/health", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
    assert r_ext.headers.get("access-control-allow-origin") is None

    # Optional Bearer auth enforcement
    monkeypatch.setenv("KOVA_API_TOKEN", "secret-local-token-32chars")
    assert client.get("/api/leads").status_code == 401
    assert client.get("/api/leads", headers={"Authorization": "Bearer secret-local-token-32chars"}).status_code == 200

    # Optional License enforcement
    monkeypatch.delenv("KOVA_API_TOKEN", raising=False)
    monkeypatch.setenv("KOVA_ENFORCE_LICENSE", "true")
    assert client.get("/api/export.csv").status_code == 402
    sk, pk = ops.generate_keypair()
    monkeypatch.setenv("KOVA_LICENSE_PUBKEY", pk)
    tok = ops.issue_license_token(sk, holder="Test Buyer")
    ops.save_license(tok, isolated_env, public_key_b64=pk)
    assert client.get("/api/export.csv").status_code == 200


def test_linkedin_mcp_bridge_and_drip_scheduling(isolated_env: Path):
    # Real LinkedIn MCP bridge hard-blocks outreach in RESEARCH_ONLY
    with pytest.raises(PermissionError, match="RESEARCH_ONLY"):
        asyncio.run(outreach.call_linkedin_mcp_tool(isolated_env, "send_message", {"message": "hi"}, dry_run=False))

    # Dry-run read works in RESEARCH_ONLY
    res = asyncio.run(outreach.call_linkedin_mcp_tool(isolated_env, "get_person_profile", {"linkedin_username": "david"}, dry_run=True))
    assert res["ok"] is True and res["dry_run"] is True

    # Drip scheduling wired in send_email_smtp
    dr = outreach.save_or_update_draft(
        isolated_env,
        "kova_ld_20261207_0042",
        "Billing API migration",
        "David saw your billing migration post and two open React roles — quick 10 min chat?",
    )
    outreach.approve_draft(isolated_env, dr["id"])
    with patch("kova_core.outreach.aiosmtplib.send", new_callable=AsyncMock):
        sent = asyncio.run(
            outreach.send_email_smtp(
                isolated_env,
                dr["id"],
                {"host": "smtp.example.com", "port": 587, "username": "me@getkova.io", "password": "app"},
            )
        )
    assert sent["sent"] is True
    assert 240 <= sent["next_drip_delay_seconds"] <= 720
