# Graph Report - KOVA  (2026-12-09)

## Corpus Check
- Corpus is ~31,186 words - fits in a single context window. You may not need a graph.

## Summary
- 444 nodes · 1016 edges · 22 communities (18 shown, 4 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 20

## God Nodes (most connected - your core abstractions)
1. `get_conn()` - 48 edges
2. `init_db()` - 27 edges
3. `utc_now_iso()` - 15 edges
4. `resolve_kova_home()` - 15 edges
5. `compilerOptions` - 15 edges
6. `get_lead()` - 14 edges
7. `get_linkedin_policy()` - 14 edges
8. `ensure_kova_dirs()` - 13 edges
9. `save_license()` - 13 edges
10. `save_or_update_draft()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `api_analytics()` --calls--> `get_analytics()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/analytics.py
- `api_get_icp()` --calls--> `get_icp_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py
- `save_icp_config()` --calls--> `utc_now_iso()`  [EXTRACTED]
  backend/kova_core/connections.py → backend/kova_core/db.py
- `api_save_icp()` --calls--> `save_icp_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py
- `api_get_alerts()` --calls--> `get_alerts_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py

## Import Cycles
- None detected.

## Communities (22 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.09
Nodes (55): AlertsPatchReq, api_activate_license(), api_analytics(), api_approve_draft(), api_backup(), api_connect_composio(), api_connect_linkedin(), api_dns_audit() (+47 more)

### Community 1 - "Community 1"
Cohesion: 0.10
Nodes (46): ensure_kova_dirs(), Path, resolve_kova_home(), api_health(), _b64url_decode(), _b64url_encode(), check_engine_ota(), create_backup_snapshot() (+38 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (40): detect_slop(), humanize_draft(), Any, Untrusted web content sanitization and deterministic anti-slop scoring/cleanup., Deterministically clean common AI-slop artifacts and re-score., Strip unsafe HTML/hidden elements and redact prompt-injection attempts., Deterministic anti-slop gate returning 0-100 human_score and matched flags., sanitize_untrusted_text() (+32 more)

### Community 3 - "Community 3"
Cohesion: 0.05
Nodes (38): dependencies, gsap, lenis, lucide-react, react, react-dom, three, devDependencies (+30 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (35): build, appId, directories, extraResources, files, nsis, productName, publish (+27 more)

### Community 5 - "Community 5"
Cohesion: 0.17
Nodes (30): utc_now_iso(), approve_draft(), call_linkedin_mcp_tool(), check_linkedin_action_allowed(), compute_drip_delay_seconds(), _count_events_since(), get_linkedin_policy(), _get_settings_map() (+22 more)

### Community 6 - "Community 6"
Cohesion: 0.08
Nodes (22): App(), MarketingLayout(), MarketingRoute, NAV_ITEMS, Props, Props, RollingGlassSphere(), SphereTargetState (+14 more)

### Community 7 - "Community 7"
Cohesion: 0.14
Nodes (19): AlertsConfig, AnalyticsData, api, ConnectionsStatus, Draft, HealthData, IcpConfig, Lead (+11 more)

### Community 8 - "Community 8"
Cohesion: 0.21
Nodes (20): get_analytics(), Any, Path, Live SQLite WAL statistical analytics for KOVA Command Desk charts, funnel, and…, configure_composio_oauth(), connect_linkedin_session(), get_alerts_config(), get_connections_status() (+12 more)

### Community 9 - "Community 9"
Cohesion: 0.14
Nodes (21): { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage, shell }, appendBootLog(), { autoUpdater }, bootSplashDataUrl(), computeHardwareId(), createWindow(), crypto, findFreePort() (+13 more)

### Community 10 - "Community 10"
Cohesion: 0.22
Nodes (19): _csv_safe(), export_leads_csv(), get_lead(), init_db(), list_leads(), Any, Connection, Isolated ~/.kova/ runtime directory management and SQLite WAL CRM store. (+11 more)

### Community 11 - "Community 11"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 12 - "Community 12"
Cohesion: 0.24
Nodes (13): isolated_env(), fixture, MonkeyPatch, Path, Brutal adversarial, concurrency, security, and MCP spec hardening tests for…, test_bearer_auth_license_gate_and_dynamic_cors(), test_csv_import_deduplicates_identical_leads(), test_linkedin_cap_atomic_under_10_concurrent_threads() (+5 more)

### Community 13 - "Community 13"
Cohesion: 0.23
Nodes (10): KOVA Local Signal Intelligence Core., fixture, MonkeyPatch, Path, Verification tests for KOVA v2 Analytics, Connections Hub…, test_analytics_endpoint_returns_real_kpis_series_and_funnel(), test_connections_hub_linkedin_smtp_and_composio_oauth(), test_editable_icp_and_alerts_persistence() (+2 more)

### Community 14 - "Community 14"
Cohesion: 0.50
Nodes (4): buildProceduralOpticalAssembly(), ExplodedOpticalEngine(), ExplodedOpticalEngineProps, PART_OFFSETS

### Community 15 - "Community 15"
Cohesion: 0.50
Nodes (3): Path, Generate a standalone offline-safe Cel-Shaded 3D Atomic-Orbital viewer for…, render_atomic_html()

## Knowledge Gaps
- **93 isolated node(s):** `kova-core`, `{ app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage, shell }`, `{ spawn, execSync }`, `crypto`, `fs` (+88 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get_conn()` connect `Community 8` to `Community 0`, `Community 1`, `Community 2`, `Community 5`, `Community 10`, `Community 12`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Why does `init_db()` connect `Community 10` to `Community 0`, `Community 1`, `Community 2`, `Community 5`, `Community 8`, `Community 12`, `Community 13`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Why does `resolve_kova_home()` connect `Community 1` to `Community 0`, `Community 10`, `Community 2`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `kova-core`, `{ app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage, shell }`, `{ spawn, execSync }` to the rest of the system?**
  _93 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.08831168831168831 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.10409745293466224 - nodes in this community are weakly interconnected._