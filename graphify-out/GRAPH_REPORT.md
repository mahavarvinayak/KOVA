# Graph Report - KOVA  (2026-12-09)

## Corpus Check
- 46 files · ~37,580 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 490 nodes · 1168 edges · 22 communities (18 shown, 4 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7adfde36`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- main.py
- ops.py
- pipeline.py
- devDependencies
- build
- get_conn
- App.tsx
- DashboardPage.tsx
- MarketingLayout.tsx
- main.js
- init_db
- compilerOptions
- KOVA — Local Signal Intelligence & Gated Outreach Engine
- OnboardingWizard.tsx
- WorkstationCharts.tsx
- build_atomic_graph.py
- build_nuitka.py
- apply-fuses.js
- preload.js
- kova-core

## God Nodes (most connected - your core abstractions)
1. `get_conn()` - 54 edges
2. `init_db()` - 29 edges
3. `resolve_kova_home()` - 18 edges
4. `get_lead()` - 17 edges
5. `utc_now_iso()` - 15 edges
6. `compilerOptions` - 15 edges
7. `get_linkedin_policy()` - 14 edges
8. `upsert_signal_lead()` - 14 edges
9. `ensure_kova_dirs()` - 13 edges
10. `save_license()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `get_analytics()` --calls--> `get_conn()`  [EXTRACTED]
  backend/kova_core/analytics.py → backend/kova_core/db.py
- `api_get_icp()` --calls--> `get_icp_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py
- `api_save_icp()` --calls--> `save_icp_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py
- `api_get_alerts()` --calls--> `get_alerts_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py
- `api_save_alerts()` --calls--> `save_alerts_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py

## Import Cycles
- None detected.

## Communities (22 total, 4 thin omitted)

### Community 0 - "main.py"
Cohesion: 0.07
Nodes (70): get_analytics(), Any, Path, Live SQLite WAL statistical analytics for KOVA Command Desk charts, funnel, and…, AlertsPatchReq, api_activate_license(), api_analytics(), api_approve_draft() (+62 more)

### Community 1 - "ops.py"
Cohesion: 0.08
Nodes (47): KOVA Local Signal Intelligence Core., _b64url_decode(), _b64url_encode(), check_engine_ota(), create_backup_snapshot(), generate_keypair(), get_hardware_id(), get_license_status() (+39 more)

### Community 2 - "pipeline.py"
Cohesion: 0.08
Nodes (52): detect_slop(), humanize_draft(), Any, Untrusted web content sanitization and deterministic anti-slop scoring/cleanup., Deterministically clean common AI-slop artifacts and re-score., Strip unsafe HTML/hidden elements and redact prompt-injection attempts., Deterministic anti-slop gate returning 0-100 human_score and matched flags., sanitize_untrusted_text() (+44 more)

### Community 3 - "devDependencies"
Cohesion: 0.05
Nodes (38): dependencies, gsap, lenis, lucide-react, react, react-dom, three, devDependencies (+30 more)

### Community 4 - "build"
Cohesion: 0.06
Nodes (35): build, appId, directories, extraResources, files, nsis, productName, publish (+27 more)

### Community 5 - "get_conn"
Cohesion: 0.12
Nodes (47): configure_composio_oauth(), connect_linkedin_session(), get_alerts_config(), get_connections_status(), get_icp_config(), _load_json_setting(), Any, Path (+39 more)

### Community 6 - "App.tsx"
Cohesion: 0.14
Nodes (20): App(), AsciiSignalMatrix(), KineticHeading(), RevealSection(), ScrollScrubStatement(), DocsPage(), QUICKSTART_STEPS, DownloadPage() (+12 more)

### Community 7 - "DashboardPage.tsx"
Cohesion: 0.11
Nodes (28): AlertsConfig, AnalyticsData, api, API_BASE, ConnectionsStatus, Draft, HealthData, Lead (+20 more)

### Community 8 - "MarketingLayout.tsx"
Cohesion: 0.28
Nodes (6): MarketingLayout(), MarketingLayoutProps, NAV_LINKS, useSmoothScroll(), WaterTideCanvas(), WaterTideCanvasProps

### Community 9 - "main.js"
Cohesion: 0.14
Nodes (21): { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage, shell }, appendBootLog(), { autoUpdater }, bootSplashDataUrl(), computeHardwareId(), createWindow(), crypto, findFreePort() (+13 more)

### Community 10 - "init_db"
Cohesion: 0.12
Nodes (35): _csv_safe(), ensure_kova_dirs(), export_leads_csv(), get_lead(), init_db(), list_leads(), Any, Connection (+27 more)

### Community 11 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 12 - "KOVA — Local Signal Intelligence & Gated Outreach Engine"
Cohesion: 0.50
Nodes (3): Architecture, KOVA — Local Signal Intelligence & Gated Outreach Engine, Quick Commands

### Community 13 - "OnboardingWizard.tsx"
Cohesion: 0.29
Nodes (7): IcpConfig, CLIENT_TYPES, DEAL_VALUES, OnboardingWizard(), OnboardingWizardProps, SERVICE_OPTIONS, TRIGGER_OPTIONS

### Community 14 - "WorkstationCharts.tsx"
Cohesion: 0.33
Nodes (5): HEATMAP_DAYS, HEATMAP_SLOTS, SeriesPoint, VelocitySplineChart(), WorkdayHeatmap7x6()

### Community 15 - "build_atomic_graph.py"
Cohesion: 0.50
Nodes (3): Path, Generate a standalone offline-safe Cel-Shaded 3D Atomic-Orbital viewer for…, render_atomic_html()

## Knowledge Gaps
- **99 isolated node(s):** `kova-core`, `{ app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage, shell }`, `{ spawn, execSync }`, `crypto`, `fs` (+94 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get_conn()` connect `get_conn` to `main.py`, `ops.py`, `init_db`, `pipeline.py`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Why does `init_db()` connect `init_db` to `main.py`, `ops.py`, `pipeline.py`, `get_conn`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Why does `resolve_kova_home()` connect `init_db` to `main.py`, `ops.py`, `pipeline.py`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `kova-core`, `{ app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage, shell }`, `{ spawn, execSync }` to the rest of the system?**
  _99 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `main.py` be split into smaller, more focused modules?**
  _Cohesion score 0.06846635367762129 - nodes in this community are weakly interconnected._
- **Should `ops.py` be split into smaller, more focused modules?**
  _Cohesion score 0.08144796380090498 - nodes in this community are weakly interconnected._
- **Should `pipeline.py` be split into smaller, more focused modules?**
  _Cohesion score 0.07987012987012987 - nodes in this community are weakly interconnected._