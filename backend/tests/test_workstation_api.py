"""Workstation UI API smoke tests: license, runtime, workday, manual lead CRUD, export, slop check, replies."""

from __future__ import annotations

import csv
import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from kova_core.db import init_db
from kova_core.main import app
from kova_core.ops import generate_keypair, get_hardware_id, issue_license_token


def test_workstation_routes_roundtrip(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KOVA_HOME", str(tmp_path))
    init_db(tmp_path, seed=True)
    client = TestClient(app)

    # 1. Runtime status uses resolve_kova_home() without NameError
    rt = client.get("/api/runtime/status")
    assert rt.status_code == 200
    rt_data = rt.json()
    assert rt_data["total_count"] == 9
    assert len(rt_data["engines"]) == 9

    # 2. License status, activation with Ed25519 keypair, and deactivation
    lic0 = client.get("/api/license/status")
    assert lic0.status_code == 200
    assert lic0.json()["status"] == "UNLICENSED"
    assert lic0.json()["hardware_id"] == get_hardware_id()

    sk_b64, pk_b64 = generate_keypair()
    monkeypatch.setenv("KOVA_LICENSE_PUBKEY", pk_b64)
    token = issue_license_token(sk_b64, holder="KOVA Operator", seats=2, hardware_id=get_hardware_id())

    bad_act = client.post("/api/license/activate", json={"token": "KOVA1.invalid.sig"})
    assert bad_act.status_code == 400

    good_act = client.post("/api/license/activate", json={"token": token})
    assert good_act.status_code == 200
    assert good_act.json()["activated"] is True
    assert good_act.json()["status"] == "ACTIVE"

    lic1 = client.get("/api/license/status")
    assert lic1.status_code == 200
    assert lic1.json()["activated"] is True

    deact = client.post("/api/license/deactivate")
    assert deact.status_code == 200
    assert deact.json()["status"] == "UNLICENSED"

    # 3. Workday schedule persistence
    wd0 = client.get("/api/workday")
    assert wd0.status_code == 200
    assert wd0.json()["daily_email_cap"] >= 1

    wd1 = client.post(
        "/api/workday",
        json={"active": False, "days": ["Mon", "Wed", "Fri"], "daily_email_cap": 35},
    )
    assert wd1.status_code == 200
    assert wd1.json()["active"] is False
    assert wd1.json()["days"] == ["Mon", "Wed", "Fri"]
    assert wd1.json()["daily_email_cap"] == 35

    # 4. Manual lead CRUD, pin toggle, CSV export, and delete
    created = client.post(
        "/api/leads",
        json={
            "full_name": "Rohan Kapoor",
            "title": "VP Engineering",
            "company_name": "Northbeam Systems",
            "company_domain": "northbeam.example",
            "email": "rohan@northbeam.example",
            "proof_hook": "Opened 4 senior platform roles in Bengaluru",
            "icp_score": 94,
        },
    )
    assert created.status_code == 200
    lead_id = created.json()["lead"]["id"]

    pinned = client.patch(f"/api/leads/{lead_id}", json={"pinned": True})
    assert pinned.status_code == 200
    listed = client.get("/api/leads")
    assert listed.status_code == 200
    assert lead_id in listed.json().get("pinned_ids", [])

    exported = client.get("/api/leads/export")
    assert exported.status_code == 200
    rows = list(csv.reader(io.StringIO(exported.text)))
    assert rows[0] == ["Name", "Title & Company", "Email & Status", "ICP", "Buying Signal (Proof-Hook)", "Stage"]
    assert any(r[0] == "Rohan Kapoor" for r in rows[1:])

    deleted = client.delete(f"/api/leads/{lead_id}")
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True

    # 5. Anti-slop live analyzer
    slop = client.post(
        "/api/outreach/check-slop",
        json={"subject": "Quick sync", "body": "I hope this email finds you well. Let us leverage synergy."},
    )
    assert slop.status_code == 200
    assert slop.json()["passed"] is False
    assert len(slop.json()["slop_flags"]) >= 1

    # 6. Replies resolve toggle + reply logging
    seed_leads = client.get("/api/leads").json()["leads"]
    target_id = seed_leads[0]["id"]
    rep = client.post(
        f"/api/replies/{target_id}",
        json={"body": "Happy to share the 2-week architecture teardown.", "resolved": True},
    )
    assert rep.status_code == 200
    assert rep.json()["ok"] is True
    listed_after = client.get("/api/leads").json()
    assert target_id in listed_after.get("resolved_ids", [])
