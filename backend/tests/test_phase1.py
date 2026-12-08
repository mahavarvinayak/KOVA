"""Phase 1 verification suite: ~/.kova/ isolation, SQLite WAL, seed parity, Ed25519 licensing, backups."""

from __future__ import annotations

import csv
import io
import json
from pathlib import Path

import pytest

from kova_core.db import (
    export_leads_csv,
    get_conn,
    get_lead,
    init_db,
    list_leads,
    resolve_kova_home,
    to_mcp_payload,
)
from kova_core.ops import (
    check_engine_ota,
    create_backup_snapshot,
    generate_keypair,
    get_license_status,
    issue_license_token,
    save_license,
    verify_license_token,
)


def test_kova_home_dirs_and_wal_mode(tmp_path: Path) -> None:
    db_path = init_db(tmp_path)
    assert db_path.exists()
    for rel in ("runtimes/py313", "runtimes/py314", "bin", "profiles/linkedin", "profiles/web", "data", "backups"):
        assert (tmp_path / rel).is_dir()

    with get_conn(tmp_path) as conn:
        mode = conn.execute("PRAGMA journal_mode;").fetchone()[0]
        assert str(mode).lower() == "wal"


def test_resolve_kova_home_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KOVA_HOME", str(tmp_path / "custom_kova"))
    assert resolve_kova_home() == (tmp_path / "custom_kova").resolve()


def test_seed_idempotency_mcp_parity_and_csv(tmp_path: Path) -> None:
    init_db(tmp_path, seed=True)
    init_db(tmp_path, seed=True)  # second run must not duplicate

    with get_conn(tmp_path) as conn:
        leads = list_leads(conn)
        assert len(leads) == 4
        lead = get_lead(conn, "kova_ld_20261207_0042")
        assert lead is not None
        mcp = to_mcp_payload(lead)

        assert mcp["lead_id"] == "kova_ld_20261207_0042"
        assert mcp["icp_score"] == 92
        assert mcp["stage"] == "DRAFT_READY"
        assert mcp["person"]["full_name"] == "David Morales"
        assert mcp["company"]["domain"] == "finstacksystems.com"
        assert mcp["contact"]["email_status"] == "VERIFIED"
        assert mcp["contact"]["is_catch_all"] is False
        assert mcp["outreach"]["human_score"] == "94/100 (PASS - 0 slop triggers)"
        assert mcp["outreach"]["approval_status"] == "PENDING_HUMAN_APPROVAL"

        csv_text = export_leads_csv(conn)
        rows = list(csv.reader(io.StringIO(csv_text)))
        assert rows[0] == ["Name", "Title & Company", "Email & Status", "ICP", "Buying Signal (Proof-Hook)", "Stage"]
        assert any(r[0] == "David Morales" for r in rows[1:])
        assert any(r[3] == "92" for r in rows[1:])
        assert any(r[5] == "DRAFT_READY" for r in rows[1:])


def test_ed25519_license_roundtrip_and_tamper(tmp_path: Path) -> None:
    init_db(tmp_path)
    assert get_license_status(tmp_path)["status"] == "UNLICENSED"

    sk_b64, pk_b64 = generate_keypair()
    token = issue_license_token(sk_b64, holder="Apex Digital Agency", plan="DESKTOP_PRO")
    payload = verify_license_token(token, public_key_b64=pk_b64)
    assert payload["holder"] == "Apex Digital Agency"

    # Tampering 1 character in payload invalidates signature
    parts = token.split(".")
    flipped = ("A" if parts[1][0] != "A" else "B") + parts[1][1:]
    tampered = f"{parts[0]}.{flipped}.{parts[2]}"
    with pytest.raises(ValueError, match="verification failed"):
        verify_license_token(tampered, public_key_b64=pk_b64)

    # Expired token rejected
    expired = issue_license_token(sk_b64, holder="Old", expires_at="2020-01-01T00:00:00+00:00")
    with pytest.raises(ValueError, match="expired"):
        verify_license_token(expired, public_key_b64=pk_b64)

    # Persistence via save_license
    saved = save_license(token, kova_home=tmp_path, public_key_b64=pk_b64)
    assert saved["activated"] is True
    status = get_license_status(tmp_path, public_key_b64=pk_b64)
    assert status["status"] == "ACTIVE"
    assert status["holder"] == "Apex Digital Agency"


def test_wal_backup_snapshot_and_ota_check(tmp_path: Path) -> None:
    init_db(tmp_path)
    sk_b64, pk_b64 = generate_keypair()
    token = issue_license_token(sk_b64, holder="Tester")
    save_license(token, kova_home=tmp_path, public_key_b64=pk_b64)

    snap = create_backup_snapshot(tmp_path, label="pre-ota")
    snap_dir = Path(snap["snapshot_dir"])
    assert (snap_dir / "kova.db").exists()
    assert (snap_dir / "license.key").exists()
    manifest = json.loads((snap_dir / "manifest.json").read_text(encoding="utf-8"))
    assert "kova.db" in manifest["files"]

    ota = check_engine_ota(
        {"version": "1.1.0", "sha256": "a" * 64, "changelog": "Added Obscura hook"},
        current_version="1.0.0",
    )
    assert ota["update_available"] is True
    ota_same = check_engine_ota({"version": "1.0.0", "sha256": "b" * 64}, current_version="1.0.0")
    assert ota_same["update_available"] is False
