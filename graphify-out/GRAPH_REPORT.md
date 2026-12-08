# Graph Report - KOVA  (2026-12-08)

## Corpus Check
- Corpus is ~23,342 words - fits in a single context window. You may not need a graph.

## Summary
- 394 nodes · 935 edges · 17 communities (13 shown, 4 thin omitted)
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
- Community 15

## God Nodes (most connected - your core abstractions)
1. `get_conn()` - 48 edges
2. `init_db()` - 27 edges
3. `utc_now_iso()` - 15 edges
4. `compilerOptions` - 15 edges
5. `get_lead()` - 14 edges
6. `get_linkedin_policy()` - 14 edges
7. `save_license()` - 13 edges
8. `save_or_update_draft()` - 13 edges
9. `send_email_smtp()` - 13 edges
10. `upsert_signal_lead()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `get_analytics()` --calls--> `get_conn()`  [EXTRACTED]
  backend/kova_core/analytics.py → backend/kova_core/db.py
- `get_icp_config()` --calls--> `get_conn()`  [EXTRACTED]
  backend/kova_core/connections.py → backend/kova_core/db.py
- `api_get_icp()` --calls--> `get_icp_config()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/connections.py
- `save_icp_config()` --calls--> `get_conn()`  [EXTRACTED]
  backend/kova_core/connections.py → backend/kova_core/db.py
- `save_icp_config()` --calls--> `utc_now_iso()`  [EXTRACTED]
  backend/kova_core/connections.py → backend/kova_core/db.py

## Import Cycles
- None detected.

## Communities (17 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.09
Nodes (58): Live SQLite WAL statistical analytics for KOVA Command Desk charts, funnel, and…, _csv_safe(), ensure_kova_dirs(), export_leads_csv(), get_conn(), get_lead(), init_db(), list_leads() (+50 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (56): get_analytics(), Any, Path, AlertsPatchReq, api_activate_license(), api_analytics(), api_approve_draft(), api_backup() (+48 more)

### Community 2 - "Community 2"
Cohesion: 0.08
Nodes (49): detect_slop(), humanize_draft(), Any, Untrusted web content sanitization and deterministic anti-slop scoring/cleanup., Deterministically clean common AI-slop artifacts and re-score., Strip unsafe HTML/hidden elements and redact prompt-injection attempts., Deterministic anti-slop gate returning 0-100 human_score and matched flags., sanitize_untrusted_text() (+41 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (35): build, appId, directories, extraResources, files, nsis, productName, publish (+27 more)

### Community 4 - "Community 4"
Cohesion: 0.09
Nodes (26): AlertsConfig, AnalyticsData, api, ConnectionsStatus, Draft, HealthData, IcpConfig, Lead (+18 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (34): dependencies, lucide-react, react, react-dom, three, devDependencies, tailwindcss, @tailwindcss/vite (+26 more)

### Community 6 - "Community 6"
Cohesion: 0.17
Nodes (30): utc_now_iso(), approve_draft(), call_linkedin_mcp_tool(), check_linkedin_action_allowed(), compute_drip_delay_seconds(), _count_events_since(), get_linkedin_policy(), _get_settings_map() (+22 more)

### Community 7 - "Community 7"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 8 - "Community 8"
Cohesion: 0.14
Nodes (18): { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage }, { autoUpdater }, computeHardwareId(), createWindow(), crypto, findFreePort(), fs, http (+10 more)

### Community 9 - "Community 9"
Cohesion: 0.25
Nodes (17): configure_composio_oauth(), connect_linkedin_session(), get_alerts_config(), get_connections_status(), get_icp_config(), _load_json_setting(), Any, Path (+9 more)

### Community 10 - "Community 10"
Cohesion: 0.22
Nodes (11): KOVA Local Signal Intelligence Core., fixture, MonkeyPatch, Path, Verification tests for KOVA v2 Analytics, Connections Hub…, test_analytics_endpoint_returns_real_kpis_series_and_funnel(), test_connections_hub_linkedin_smtp_and_composio_oauth(), test_editable_icp_and_alerts_persistence() (+3 more)

## Knowledge Gaps
- **79 isolated node(s):** `kova-core`, `{ app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage }`, `{ spawn, execSync }`, `crypto`, `fs` (+74 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get_conn()` connect `Community 0` to `Community 1`, `Community 2`, `Community 9`, `Community 6`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Why does `init_db()` connect `Community 0` to `Community 1`, `Community 2`, `Community 10`, `Community 6`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Why does `save_license()` connect `Community 0` to `Community 1`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **What connects `kova-core`, `{ app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, safeStorage }`, `{ spawn, execSync }` to the rest of the system?**
  _79 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.08602150537634409 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08521303258145363 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.08055152394775036 - nodes in this community are weakly interconnected._