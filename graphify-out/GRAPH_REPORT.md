# Graph Report - KOVA  (2026-12-07)

## Corpus Check
- Corpus is ~15,807 words - fits in a single context window. You may not need a graph.

## Summary
- 308 nodes · 678 edges · 14 communities (12 shown, 2 thin omitted)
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
- Community 12

## God Nodes (most connected - your core abstractions)
1. `get_conn()` - 34 edges
2. `init_db()` - 25 edges
3. `compilerOptions` - 15 edges
4. `get_lead()` - 13 edges
5. `get_linkedin_policy()` - 13 edges
6. `utc_now_iso()` - 12 edges
7. `resolve_kova_home()` - 12 edges
8. `send_email_smtp()` - 12 edges
9. `poll_imap_replies_and_bounces()` - 12 edges
10. `upsert_signal_lead()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `upsert_signal_lead()` --calls--> `utc_now_iso()`  [EXTRACTED]
  backend/kova_core/pipeline.py → backend/kova_core/db.py
- `api_health()` --calls--> `resolve_kova_home()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/db.py
- `_find_bin()` --calls--> `resolve_kova_home()`  [EXTRACTED]
  backend/kova_core/pipeline.py → backend/kova_core/db.py
- `_find_theharvester_py314()` --calls--> `resolve_kova_home()`  [EXTRACTED]
  backend/kova_core/pipeline.py → backend/kova_core/db.py
- `api_enrich_lead()` --calls--> `get_conn()`  [EXTRACTED]
  backend/kova_core/main.py → backend/kova_core/db.py

## Import Cycles
- None detected.

## Communities (14 total, 2 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.12
Nodes (38): api_activate_license(), api_approve_draft(), api_backup(), api_dns_audit(), api_export_csv(), api_get_lead(), api_get_linkedin(), api_health() (+30 more)

### Community 1 - "Community 1"
Cohesion: 0.12
Nodes (35): detect_slop(), humanize_draft(), Any, Untrusted web content sanitization and deterministic anti-slop scoring/cleanup., Deterministically clean common AI-slop artifacts and re-score., Strip unsafe HTML/hidden elements and redact prompt-injection attempts., Deterministic anti-slop gate returning 0-100 human_score and matched flags., sanitize_untrusted_text() (+27 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (35): build, appId, directories, extraResources, files, nsis, productName, publish (+27 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (34): dependencies, lucide-react, react, react-dom, three, devDependencies, tailwindcss, @tailwindcss/vite (+26 more)

### Community 4 - "Community 4"
Cohesion: 0.10
Nodes (26): api, Draft, HealthData, Lead, LinkedInPolicy, OutboxItem, App(), createRoundedPlateGeometry() (+18 more)

### Community 5 - "Community 5"
Cohesion: 0.13
Nodes (31): ensure_kova_dirs(), Path, resolve_kova_home(), KOVA Local Signal Intelligence Core., _b64url_decode(), _b64url_encode(), check_engine_ota(), create_backup_snapshot() (+23 more)

### Community 6 - "Community 6"
Cohesion: 0.21
Nodes (25): get_conn(), utc_now_iso(), approve_draft(), check_linkedin_action_allowed(), _count_events_since(), get_linkedin_policy(), _get_settings_map(), poll_imap_replies_and_bounces() (+17 more)

### Community 7 - "Community 7"
Cohesion: 0.22
Nodes (19): _csv_safe(), export_leads_csv(), get_lead(), init_db(), list_leads(), Any, Isolated ~/.kova/ runtime directory management and SQLite WAL CRM store., _seed_demo_lead() (+11 more)

### Community 8 - "Community 8"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+12 more)

### Community 9 - "Community 9"
Cohesion: 0.16
Nodes (13): { app, BrowserWindow, dialog, ipcMain }, { autoUpdater }, createWindow(), findFreePort(), fs, http, net, os (+5 more)

## Knowledge Gaps
- **78 isolated node(s):** `kova-core`, `{ app, BrowserWindow, dialog, ipcMain }`, `{ spawn, execSync }`, `fs`, `http` (+73 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get_conn()` connect `Community 6` to `Community 0`, `Community 1`, `Community 5`, `Community 7`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Why does `init_db()` connect `Community 7` to `Community 0`, `Community 1`, `Community 5`, `Community 6`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **What connects `kova-core`, `{ app, BrowserWindow, dialog, ipcMain }`, `{ spawn, execSync }` to the rest of the system?**
  _78 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.1214574898785425 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.1166429587482219 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._