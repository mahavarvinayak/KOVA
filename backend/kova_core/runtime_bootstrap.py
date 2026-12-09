"""Local-first runtime bootstrapper & engine orchestrator for KOVA Desktop.

Provisions and verifies isolated local runtimes under ~/.kova/runtimes, ~/.kova/venvs,
and ~/.kova/bin using `uv` so all signal, verification, and outreach engines run
strictly on the buyer's Mac or Windows workstation with zero cloud servers.
"""

from __future__ import annotations

import os
import platform
import shutil
import subprocess
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from .db import ensure_kova_dirs, resolve_kova_home


@dataclass(frozen=True)
class EngineSpec:
    id: str
    kind: str  # "binary" | "py313_venv" | "py314_venv" | "core_py"
    executable: str
    source_repo: str
    description: str


LOCAL_ENGINES: tuple[EngineSpec, ...] = (
    EngineSpec(
        id="uv",
        kind="binary",
        executable="uv",
        source_repo="https://github.com/astral-sh/uv",
        description="Portable local Python 3.13 & 3.14 toolchain manager",
    ),
    EngineSpec(
        id="obscura",
        kind="binary",
        executable="obscura",
        source_repo="https://github.com/h4ckf0r0day/obscura",
        description="Tier-1 local stealth web reader",
    ),
    EngineSpec(
        id="agent-browser",
        kind="binary",
        executable="agent-browser",
        source_repo="https://github.com/vercel-labs/agent-browser",
        description="Tier-2 SPA fallback browser engine",
    ),
    EngineSpec(
        id="reacher",
        kind="binary",
        executable="check_if_email_exists",
        source_repo="https://github.com/reacherhq/check-if-email-exists",
        description="Local SMTP & catch-all email verifier",
    ),
    EngineSpec(
        id="jobspy",
        kind="core_py",
        executable="python-jobspy",
        source_repo="https://github.com/speedyapply/JobSpy",
        description="Zero-login hiring signal extractor",
    ),
    EngineSpec(
        id="theharvester",
        kind="py314_venv",
        executable="theHarvester",
        source_repo="https://github.com/laramies/theHarvester",
        description="Isolated passive OSINT subprocess (Python 3.14)",
    ),
    EngineSpec(
        id="linkedin-mcp",
        kind="py313_venv",
        executable="linkedin-mcp-server",
        source_repo="https://github.com/stickerdaniel/linkedin-mcp-server",
        description="Dual-mode local LinkedIn connector (Python 3.13)",
    ),
    EngineSpec(
        id="checkdmarc",
        kind="core_py",
        executable="checkdmarc",
        source_repo="https://github.com/domainaware/checkdmarc",
        description="SPF/DKIM/DMARC domain reputation shield",
    ),
    EngineSpec(
        id="smtp-imap",
        kind="core_py",
        executable="aiosmtplib",
        source_repo="https://github.com/cole/aiosmtplib",
        description="Direct local SMTP/IMAP mail & reply watcher",
    ),
)


def _exe_name(base: str) -> str:
    return f"{base}.exe" if platform.system() == "Windows" and not base.endswith(".exe") else base


def _resolve_local_executable(spec: EngineSpec, kova_home: Path) -> str | None:
    bin_dir = kova_home / "bin"
    if spec.kind == "binary":
        candidate = bin_dir / _exe_name(spec.executable)
        if candidate.exists():
            return str(candidate)
        found = shutil.which(spec.executable)
        return found
    if spec.kind == "py314_venv":
        venv_bin = "Scripts" if platform.system() == "Windows" else "bin"
        candidate = kova_home / "venvs" / "harvester314" / venv_bin / _exe_name(spec.executable)
        if candidate.exists():
            return str(candidate)
        return shutil.which(spec.executable)
    if spec.kind == "py313_venv":
        venv_bin = "Scripts" if platform.system() == "Windows" else "bin"
        candidate = kova_home / "venvs" / "linkedin313" / venv_bin / _exe_name(spec.executable)
        if candidate.exists():
            return str(candidate)
        return shutil.which(spec.executable)
    if spec.kind == "core_py":
        try:
            mod_name = {"python-jobspy": "jobspy"}.get(spec.executable, spec.executable)
            __import__(mod_name)
            return f"builtin:{mod_name}"
        except ImportError:
            return None
    return None


def get_local_runtime_status(kova_home: Path | str | None = None) -> dict[str, Any]:
    """Return readiness of every local engine & isolated venv inside ~/.kova."""
    home = ensure_kova_dirs(resolve_kova_home(kova_home))
    engines: list[dict[str, Any]] = []
    ready_count = 0
    for spec in LOCAL_ENGINES:
        resolved = _resolve_local_executable(spec, home)
        ready = resolved is not None
        if ready:
            ready_count += 1
        engines.append(
            {
                **asdict(spec),
                "ready": ready,
                "available": ready,
                "resolved_path": resolved,
                "location": resolved,
            }
        )
    return {
        "kova_home": str(home),
        "platform": platform.system(),
        "arch": platform.machine(),
        "ready_count": ready_count,
        "total_engines": len(LOCAL_ENGINES),
        "total_count": len(LOCAL_ENGINES),
        "engines": engines,
    }


def provision_local_engines(
    kova_home: Path | str | None = None,
    install_optional: bool = False,
) -> dict[str, Any]:
    """Ensure ~/.kova/runtimes, ~/.kova/venvs, and ~/.kova/bin exist and optionally provision via `uv`."""
    home = ensure_kova_dirs(resolve_kova_home(kova_home))
    runtimes_dir = home / "runtimes"
    venvs_dir = home / "venvs"
    bin_dir = home / "bin"
    for d in (runtimes_dir, venvs_dir, bin_dir):
        d.mkdir(parents=True, exist_ok=True)

    actions: list[dict[str, Any]] = []
    uv_bin = _resolve_local_executable(LOCAL_ENGINES[0], home)

    if install_optional and uv_bin:
        env = {**os.environ, "UV_PYTHON_INSTALL_DIR": str(runtimes_dir)}
        commands = [
            ("install_py313", [uv_bin, "python", "install", "3.13"]),
            ("install_py314", [uv_bin, "python", "install", "3.14"]),
            ("venv_linkedin313", [uv_bin, "venv", str(venvs_dir / "linkedin313"), "--python", "3.13"]),
            ("venv_harvester314", [uv_bin, "venv", str(venvs_dir / "harvester314"), "--python", "3.14"]),
            (
                "install_linkedin_mcp",
                [uv_bin, "pip", "install", "--python", str(venvs_dir / "linkedin313"), "linkedin-mcp-server"],
            ),
            (
                "install_theharvester",
                [uv_bin, "pip", "install", "--python", str(venvs_dir / "harvester314"), "theHarvester"],
            ),
        ]
        for step, cmd in commands:
            try:
                proc = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=120)
                actions.append({"step": step, "ok": proc.returncode == 0, "rc": proc.returncode})
            except Exception as exc:  # noqa: BLE001
                actions.append({"step": step, "ok": False, "error": str(exc)})

    status = get_local_runtime_status(home)
    status["provision_actions"] = actions
    return status
