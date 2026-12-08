"""Offline Ed25519 licensing, hardware-ID binding, WAL-safe backups, and engine OTA manifest checks."""

from __future__ import annotations

import base64
import hashlib
import json
import os
import platform
import re
import shutil
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from nacl.encoding import Base64Encoder
from nacl.exceptions import BadSignatureError
from nacl.signing import SigningKey, VerifyKey

from . import ENGINE_VERSION
from .db import ensure_kova_dirs, resolve_kova_home

DEFAULT_PUBLIC_KEY_B64 = "7pP5c+6nW5Q0gN6l7n1o4yK8Z3B1kM2n0r4vT8xW6cM="
TOKEN_PREFIX = "KOVA1"


def get_hardware_id() -> str:
    """Compute a stable, anonymized SHA-256 hardware fingerprint for 1-2 device seat binding."""
    raw = f"{platform.system()}|{platform.machine()}|{platform.node()}|{uuid.getnode()}"
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest().upper()
    return f"HW-{digest[:4]}-{digest[4:8]}-{digest[8:12]}"


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + pad)


def generate_keypair() -> tuple[str, str]:
    """Generate (signing_key_b64, public_key_b64) for offline key issuance."""
    sk = SigningKey.generate()
    return (
        sk.encode(encoder=Base64Encoder).decode("ascii"),
        sk.verify_key.encode(encoder=Base64Encoder).decode("ascii"),
    )


def issue_license_token(
    signing_key_b64: str,
    holder: str,
    plan: str = "WORKSTATION_PRO",
    expires_at: str | None = None,
    seats: int = 2,
    hardware_id: str | None = None,
) -> str:
    """Create a signed offline KOVA1 license token."""
    if not holder.strip():
        raise ValueError("License holder must be non-empty.")
    payload: dict[str, Any] = {
        "v": 1,
        "holder": holder.strip(),
        "plan": plan.strip(),
        "seats": int(seats),
        "issued_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
    }
    if expires_at:
        payload["expires_at"] = expires_at
    if hardware_id:
        payload["hardware_id"] = hardware_id.strip()
    payload_bytes = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    sk = SigningKey(signing_key_b64.encode("ascii"), encoder=Base64Encoder)
    sig_bytes = sk.sign(payload_bytes).signature
    return f"{TOKEN_PREFIX}.{_b64url_encode(payload_bytes)}.{_b64url_encode(sig_bytes)}"


def verify_license_token(token: str, public_key_b64: str | None = None) -> dict[str, Any]:
    """Verify Ed25519 signature, optional expiry, and optional hardware binding."""
    parts = token.strip().split(".")
    if len(parts) != 3 or parts[0] != TOKEN_PREFIX:
        raise ValueError("Malformed license token format.")
    try:
        payload_bytes = _b64url_decode(parts[1])
        sig_bytes = _b64url_decode(parts[2])
        pub_b64 = public_key_b64 or os.environ.get("KOVA_LICENSE_PUBKEY") or DEFAULT_PUBLIC_KEY_B64
        vk = VerifyKey(pub_b64.encode("ascii"), encoder=Base64Encoder)
        vk.verify(payload_bytes, sig_bytes)
        payload = json.loads(payload_bytes.decode("utf-8"))
    except (BadSignatureError, Exception) as exc:
        raise ValueError(f"License verification failed: {exc}") from exc

    exp = payload.get("expires_at")
    if exp:
        exp_dt = datetime.fromisoformat(exp)
        if exp_dt.tzinfo is None:
            exp_dt = exp_dt.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > exp_dt:
            raise ValueError("License token has expired.")

    bound_hw = payload.get("hardware_id")
    if bound_hw and bound_hw != get_hardware_id():
        raise ValueError("License token is bound to a different workstation hardware ID.")
    return payload


def save_license(token: str, kova_home: Path | str | None = None, public_key_b64: str | None = None) -> dict[str, Any]:
    """Validate token before writing ~/.kova/license.key."""
    payload = verify_license_token(token, public_key_b64=public_key_b64)
    root = ensure_kova_dirs(kova_home)
    (root / "license.key").write_text(token.strip(), encoding="utf-8")
    return {"activated": True, "status": "ACTIVE", "hardware_id": get_hardware_id(), **payload}


def get_license_status(kova_home: Path | str | None = None, public_key_b64: str | None = None) -> dict[str, Any]:
    root = resolve_kova_home(kova_home)
    hw_id = get_hardware_id()
    key_path = root / "license.key"
    if not key_path.exists():
        return {"activated": False, "status": "UNLICENSED", "holder": None, "plan": "EVALUATION", "seats": 2, "hardware_id": hw_id}
    try:
        payload = verify_license_token(key_path.read_text(encoding="utf-8"), public_key_b64=public_key_b64)
        return {"activated": True, "status": "ACTIVE", "hardware_id": hw_id, **payload}
    except ValueError as exc:
        return {"activated": False, "status": "INVALID", "error": str(exc), "holder": None, "plan": "EVALUATION", "hardware_id": hw_id}


def require_license_if_enforced(kova_home: Path | str | None = None) -> dict[str, Any]:
    """Enforce active Ed25519 license when KOVA_ENFORCE_LICENSE=true/1."""
    status = get_license_status(kova_home)
    enforced = os.environ.get("KOVA_ENFORCE_LICENSE", "").strip().lower() in {"1", "true", "yes"}
    if enforced and not status.get("activated"):
        raise PermissionError(f"Active KOVA license required (current status: {status.get('status')}).")
    return status


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def create_backup_snapshot(kova_home: Path | str | None = None, label: str = "manual") -> dict[str, Any]:
    """Create a WAL-consistent online SQLite snapshot and license backup."""
    root = ensure_kova_dirs(kova_home)
    safe_label = re.sub(r"[^a-zA-Z0-9_-]", "-", label.strip()) or "manual"
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    snap_dir = root / "backups" / f"{stamp}_{safe_label}"
    snap_dir.mkdir(parents=True, exist_ok=True)

    checksums: dict[str, str] = {}
    db_src = root / "data" / "kova.db"
    if db_src.exists():
        db_dst = snap_dir / "kova.db"
        with sqlite3.connect(db_src) as src_conn, sqlite3.connect(db_dst) as dst_conn:
            src_conn.backup(dst_conn)
        checksums["kova.db"] = _sha256_file(db_dst)

    lic_src = root / "license.key"
    if lic_src.exists():
        lic_dst = snap_dir / "license.key"
        shutil.copy2(lic_src, lic_dst)
        checksums["license.key"] = _sha256_file(lic_dst)

    manifest = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "engine_version": ENGINE_VERSION,
        "label": safe_label,
        "files": checksums,
    }
    (snap_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return {"snapshot_dir": str(snap_dir), **manifest}


def _parse_semver(ver: str) -> tuple[int, int, int]:
    parts = ver.strip().lstrip("v").split(".")
    if len(parts) != 3 or not all(p.isdigit() for p in parts):
        raise ValueError(f"Invalid semver: {ver}")
    return (int(parts[0]), int(parts[1]), int(parts[2]))


def check_engine_ota(manifest: dict[str, Any], current_version: str = ENGINE_VERSION) -> dict[str, Any]:
    """Evaluate an engine OTA manifest without overwriting local data/profiles."""
    latest = str(manifest.get("version", "")).strip()
    sha = str(manifest.get("sha256", "")).strip()
    if not latest or len(sha) != 64:
        raise ValueError("OTA manifest requires valid semver 'version' and 64-char 'sha256'.")
    update_available = _parse_semver(latest) > _parse_semver(current_version)
    return {
        "update_available": update_available,
        "current_version": current_version,
        "latest_version": latest,
        "download_url": manifest.get("download_url", ""),
        "changelog": manifest.get("changelog", ""),
    }
