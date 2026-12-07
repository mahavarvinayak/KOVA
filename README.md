# KOVA — Local Signal Intelligence & Gated Outreach Engine

Local-first B2B Signal Intelligence, OSINT enrichment, anti-slop verification, and Windows desktop distribution built around isolated `~/.kova/` storage and SQLite WAL.

## Architecture

- **`backend/kova_core/` (`uv`, Python 3.13):**
  - `db.py` — `~/.kova/` directory contract, SQLite WAL store (`leads`, `drafts`, `events`, `settings`), CSV formula-safe export, `/mcp` payload formatting.
  - `pipeline.py` — `JobSpy` hiring signals, `httpx`/`bs4` + optional `~/.kova/bin/obscura` enrichment, isolated Python 3.14 `theHarvester` subprocess hook, `checkdmarc` DNS gate, honest email/Port-25 verifier.
  - `humanizer.py` — Untrusted HTML prompt-injection sanitizer, deterministic `detect_slop` (`0–100`), and `humanize_draft`.
  - `outreach.py` — LinkedIn `RESEARCH_ONLY` / `OUTREACH_ENABLED` pacer + 24h circuit breaker, Approval Outbox, `aiosmtplib` Port 587 STARTTLS plain-text drip, `imap_tools` Port 993 reply/bounce auto-stop (`mark_seen=False`).
  - `ops.py` — Offline `Ed25519` licensing, WAL-safe `.backup()` snapshots, and OTA version manifest evaluator.
  - `main.py` — FastAPI REST + `/mcp` JSON-RPC gateway + built SPA server (`127.0.0.1:8420`).
- **`frontend/` (React 19 + Vite + Tailwind v4 + Three.js):**
  - `/` Landing & Architecture Showcase (`LandingPage.tsx`) + `/app` Desktop Cockpit (`DashboardPage.tsx`, `TelemetryWidgets.tsx`, `KovaCanvas3D.tsx`, `LeadProofPanel.tsx`).
- **`desktop/` (Electron + `electron-builder` NSIS + `electron-updater`):**
  - Frameless Windows 11 desktop wrapper supervising the `uv` / Python FastAPI sidecar under user-writable `~/.kova/runtimes/py313/.venv`.
- **`graphify-out/`:** Codebase knowledge graph (`GRAPH_REPORT.md`, `graph.json`, `graph.html`) for rapid AI/developer onboarding.

## Quick Commands

```powershell
# Backend tests
cd backend; uv sync --python 3.13; uv run pytest -v

# Frontend build
cd frontend; npm install; npm run build

# Run local web server (http://127.0.0.1:8420)
.\start_kova.ps1

# Run Electron desktop shell
.\start_kova.ps1 -Desktop
```
