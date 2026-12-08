"""Verification tests for KOVA v2 Analytics, Connections Hub (Composio/SMTP/LinkedIn), Editable ICP, Alerts, and Hardware Seat Binding."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from kova_core import db, ops
from kova_core.main import app


@pytest.fixture()
def v2_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("KOVA_HOME", str(tmp_path))
    monkeypatch.delenv("KOVA_API_TOKEN", raising=False)
    monkeypatch.delenv("KOVA_ENFORCE_LICENSE", raising=False)
    db.init_db(tmp_path, seed=True)
    return tmp_path


def test_analytics_endpoint_returns_real_kpis_series_and_funnel(v2_env: Path):
    client = TestClient(app)
    r = client.get("/api/analytics?range_days=30")
    assert r.status_code == 200
    data = r.json()
    assert data["kpis"]["total_leads"] >= 4
    assert data["kpis"]["verified_leads"] >= 4
    assert len(data["series"]) == 14
    assert len(data["funnel"]) == 5
    assert len(data["recent_movements"]) >= 1


def test_editable_icp_and_alerts_persistence(v2_env: Path):
    client = TestClient(app)
    r_icp = client.post(
        "/api/icp",
        json={
            "target_roles": ["Founder", "VP Engineering"],
            "geographies": ["United States", "India"],
            "onboarding_completed": True,
        },
    )
    assert r_icp.status_code == 200
    assert r_icp.json()["onboarding_completed"] is True
    assert "Founder" in client.get("/api/icp").json()["target_roles"]

    r_al = client.post("/api/alerts", json={"morning_digest_email": True, "alert_email": "ops@kova.ai"})
    assert r_al.status_code == 200
    assert client.get("/api/alerts").json()["alert_email"] == "ops@kova.ai"


def test_connections_hub_linkedin_smtp_and_composio_oauth(v2_env: Path):
    client = TestClient(app)

    r_li = client.post("/api/connections/linkedin/connect", json={"account_label": "Alex LinkedIn"})
    assert r_li.status_code == 200
    assert r_li.json()["connected"] is True

    r_smtp = client.post(
        "/api/connections/smtp/test",
        json={"host": "smtp.example.com", "port": 587, "username": "alex@example.com", "password": "app", "dry_run": True},
    )
    assert r_smtp.status_code == 200
    assert r_smtp.json()["ok"] is True

    r_comp = client.post(
        "/api/connections/composio",
        json={"api_key": "comp_live_test_key", "connected_email": "alex@kova.ai", "provider": "google"},
    )
    assert r_comp.status_code == 200
    assert r_comp.json()["provider"] == "composio"

    conn = client.get("/api/connections").json()
    assert conn["linkedin"]["connected"] is True
    assert conn["email"]["active_provider"] == "composio"
    assert len(conn["ai_assistants"]["clients"]) == 4


def test_hardware_bound_license_rejects_wrong_machine(v2_env: Path):
    sk, pk = ops.generate_keypair()
    good_tok = ops.issue_license_token(sk, holder="Buyer", hardware_id=ops.get_hardware_id())
    assert ops.verify_license_token(good_tok, public_key_b64=pk)["holder"] == "Buyer"

    wrong_tok = ops.issue_license_token(sk, holder="Pirate", hardware_id="HW-0000-0000-0000")
    with pytest.raises(ValueError, match="different workstation hardware ID"):
        ops.verify_license_token(wrong_tok, public_key_b64=pk)


def test_zero_opensource_repo_names_leaked_in_frontend_pages():
    pages_dir = Path(__file__).resolve().parents[2] / "frontend" / "src" / "pages"
    combined = "\n".join(p.read_text(encoding="utf-8") for p in pages_dir.glob("*.tsx")).lower()
    for forbidden in ("jobspy", "theharvester", "obscura", "reacher", "checkdmarc", "aiosmtplib", "imap_tools", "sqlite"):
        assert forbidden not in combined, f"Forbidden internal repo name '{forbidden}' leaked in frontend UI!"
