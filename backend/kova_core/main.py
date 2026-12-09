"""FastAPI REST server, spec-compliant /mcp JSON-RPC gateway, and static frontend host."""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import ENGINE_VERSION
from .analytics import get_analytics
from .connections import (
    configure_composio_oauth,
    connect_linkedin_session,
    get_alerts_config,
    get_connections_status,
    get_icp_config,
    save_alerts_config,
    save_icp_config,
    test_and_save_smtp_connection,
)
from .db import export_leads_csv, get_conn, get_lead, init_db, list_leads, resolve_kova_home, to_mcp_payload
from .humanizer import detect_slop, humanize_draft
from .runtime_bootstrap import get_local_runtime_status, provision_local_engines
from .ops import create_backup_snapshot, get_hardware_id, get_license_status, require_license_if_enforced, save_license
from .outreach import (
    approve_draft,
    call_linkedin_mcp_tool,
    check_linkedin_action_allowed,
    get_linkedin_policy,
    poll_imap_replies_and_bounces,
    save_or_update_draft,
    send_email_smtp,
    set_linkedin_policy,
)
from .pipeline import (
    audit_sender_dns,
    enrich_company,
    fetch_jobspy_signals,
    import_csv_leads,
    run_theharvester_p0,
    upsert_signal_lead,
    verify_email_honest,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db(seed=True)
    yield


app = FastAPI(title="KOVA Local Engine", version=ENGINE_VERSION, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://(127\.0\.0\.1|localhost)(:\d+)?$",
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def local_auth_and_license_guard(request: Request, call_next):
    path = request.url.path
    api_token = os.environ.get("KOVA_API_TOKEN", "").strip()
    if api_token and (path.startswith("/api/") or path.startswith("/mcp")) and path != "/api/health":
        auth = request.headers.get("Authorization", "")
        if auth != f"Bearer {api_token}":
            return JSONResponse(status_code=401, content={"detail": "Unauthorized: valid Bearer token required."})

    if path in {"/api/export.csv", "/api/signals/run"} or path.startswith("/api/outbox"):
        try:
            require_license_if_enforced()
        except PermissionError as exc:
            return JSONResponse(status_code=402, content={"detail": str(exc)})

    return await call_next(request)


class CsvImportReq(BaseModel):
    csv_text: str


class SignalsRunReq(BaseModel):
    search_term: str
    location: str = "Remote"
    results_wanted: int = 10
    local_maps_mode: bool = False


class DnsAuditReq(BaseModel):
    domain: str


class HumanizerReq(BaseModel):
    subject: str = ""
    body: str
    auto_humanize: bool = False


class DraftSaveReq(BaseModel):
    subject: str
    body: str
    channel: str = "EMAIL_AND_LINKEDIN"


class LinkedInPolicyReq(BaseModel):
    mode: str | None = None
    preset: str | None = None
    custom_limit: int | None = None
    clear_breaker: bool = False


class LinkedInConnectReq(BaseModel):
    account_label: str = "Workstation LinkedIn Session"
    check_live: bool = False


class SmtpSendReq(BaseModel):
    host: str
    port: int = 587
    username: str
    password: str
    in_reply_to: str | None = None
    enforce_drip: bool = False


class SmtpTestReq(BaseModel):
    host: str
    port: int = 587
    username: str
    password: str
    dry_run: bool = False


class ComposioConnectReq(BaseModel):
    api_key: str
    connected_email: str
    provider: str = "google"


class ImapPollReq(BaseModel):
    host: str
    port: int = 993
    username: str
    password: str
    folder: str = "INBOX"


class LicenseReq(BaseModel):
    token: str


class IcpPatchReq(BaseModel):
    target_roles: list[str] | None = None
    target_industries: list[str] | None = None
    min_employees: int | None = None
    max_employees: int | None = None
    geographies: list[str] | None = None
    exclusion_domains: list[str] | None = None
    voice_tone: str | None = None
    onboarding_completed: bool | None = None
    services: list[str] | None = None
    primary_service: str | None = None
    deal_value: str | None = None
    value_prop: str | None = None
    client_types: list[str] | None = None
    buying_triggers: list[str] | None = None


class ManualLeadReq(BaseModel):
    full_name: str
    title: str = ""
    company_name: str
    company_domain: str = ""
    email: str = ""
    proof_hook: str = "Added manually"
    signal_source: str = "Manual Entry"
    icp_score: int = 85


class LeadPatchReq(BaseModel):
    pinned: bool | None = None
    stage: str | None = None


class ReplyActionReq(BaseModel):
    body: str = ""
    resolved: bool | None = None


class WorkdayPatchReq(BaseModel):
    active: bool | None = None
    days: list[str] | None = None
    start_hour: str | None = None
    end_hour: str | None = None
    daily_email_cap: int | None = None
    pause_on_sleep: bool | None = None
    launch_at_login: bool | None = None
    minimize_to_tray: bool | None = None
    auto_backup_before_ota: bool | None = None


class AlertsPatchReq(BaseModel):
    desktop_toasts: bool | None = None
    email_on_session_expiry: bool | None = None
    email_on_bounce_spike: bool | None = None
    morning_digest_email: bool | None = None
    alert_email: str | None = None


@app.get("/api/health")
def api_health() -> dict[str, Any]:
    with get_conn() as conn:
        stage_rows = conn.execute("SELECT stage, COUNT(*) as cnt FROM leads GROUP BY stage").fetchall()
        outbox_pending = conn.execute(
            "SELECT COUNT(*) FROM drafts WHERE approval_status = 'PENDING_HUMAN_APPROVAL'"
        ).fetchone()[0]
    counts = {r["stage"]: r["cnt"] for r in stage_rows}
    return {
        "status": "ok",
        "engine_version": ENGINE_VERSION,
        "kova_home": str(resolve_kova_home()),
        "hardware_id": get_hardware_id(),
        "license": get_license_status(),
        "linkedin": get_linkedin_policy(),
        "stage_counts": counts,
        "outbox_pending": int(outbox_pending),
    }


@app.get("/api/analytics")
def api_analytics(range_days: int = 30) -> dict[str, Any]:
    return get_analytics(None, range_days=range_days)


@app.get("/api/icp")
def api_get_icp() -> dict[str, Any]:
    return get_icp_config(None)


@app.post("/api/icp")
def api_save_icp(req: IcpPatchReq) -> dict[str, Any]:
    return save_icp_config(None, req.model_dump())


@app.get("/api/alerts")
def api_get_alerts() -> dict[str, Any]:
    return get_alerts_config(None)


@app.post("/api/alerts")
def api_save_alerts(req: AlertsPatchReq) -> dict[str, Any]:
    return save_alerts_config(None, req.model_dump())


@app.get("/api/connections")
def api_get_connections(request: Request) -> dict[str, Any]:
    base = str(request.base_url).rstrip("/")
    return get_connections_status(None, base_url=base)


@app.post("/api/connections/smtp/test")
async def api_test_smtp(req: SmtpTestReq) -> dict[str, Any]:
    try:
        return await test_and_save_smtp_connection(
            None, req.host, req.port, req.username, req.password, dry_run=req.dry_run
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"SMTP connection failed: {exc}") from exc


@app.post("/api/connections/composio")
def api_connect_composio(req: ComposioConnectReq) -> dict[str, Any]:
    try:
        return configure_composio_oauth(None, req.api_key, req.connected_email, provider=req.provider)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/connections/linkedin/connect")
async def api_connect_linkedin(req: LinkedInConnectReq) -> dict[str, Any]:
    return await connect_linkedin_session(None, account_label=req.account_label, check_live=req.check_live)


@app.get("/api/leads")
def api_list_leads(stage: str | None = None, limit: int = 100) -> dict[str, Any]:
    safe_limit = max(1, min(limit, 1000))
    with get_conn() as conn:
        items = list_leads(conn, stage=stage, limit=safe_limit)
        flags = conn.execute(
            "SELECT key, value FROM settings WHERE key LIKE 'pin_%' OR key LIKE 'reply_resolved_%'"
        ).fetchall()
    pinned_ids = [r["key"][4:] for r in flags if r["key"].startswith("pin_") and r["value"] == "true"]
    resolved_ids = [r["key"][15:] for r in flags if r["key"].startswith("reply_resolved_") and r["value"] == "true"]
    return {"count": len(items), "leads": items, "pinned_ids": pinned_ids, "resolved_ids": resolved_ids}


@app.get("/api/leads/export")
@app.get("/api/export.csv")
def api_export_csv(stage: str | None = None) -> Response:
    with get_conn() as conn:
        csv_data = export_leads_csv(conn, stage=stage)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="kova_leads.csv"'},
    )


@app.post("/api/leads")
def api_create_lead(req: ManualLeadReq) -> dict[str, Any]:
    lead_id = upsert_signal_lead(None, req.model_dump())
    with get_conn() as conn:
        lead = get_lead(conn, lead_id)
    return {"lead": lead}


@app.get("/api/leads/{lead_id}")
def api_get_lead(lead_id: str) -> dict[str, Any]:
    with get_conn() as conn:
        lead = get_lead(conn, lead_id)
        if not lead:
            raise HTTPException(status_code=404, detail="Lead not found")
        return {"lead": lead, "mcp_payload": to_mcp_payload(lead)}


@app.patch("/api/leads/{lead_id}")
def api_patch_lead(lead_id: str, req: LeadPatchReq) -> dict[str, Any]:
    with get_conn() as conn:
        lead = get_lead(conn, lead_id)
        if not lead:
            raise HTTPException(status_code=404, detail="Lead not found")
        if req.stage:
            conn.execute("UPDATE leads SET stage = ? WHERE id = ?", (req.stage, lead_id))
        if req.pinned is not None:
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
                (f"pin_{lead_id}", "true" if req.pinned else "false"),
            )
        conn.commit()
    return {"ok": True, "lead_id": lead_id}


@app.delete("/api/leads/{lead_id}")
def api_delete_lead(lead_id: str) -> dict[str, Any]:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM leads WHERE id = ?", (lead_id,))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Lead not found")
    return {"deleted": True, "lead_id": lead_id}


@app.post("/api/leads/import-csv")
def api_import_csv(req: CsvImportReq) -> dict[str, Any]:
    return import_csv_leads(None, req.csv_text)


@app.post("/api/signals/run")
def api_run_signals(req: SignalsRunReq) -> dict[str, Any]:
    signals = fetch_jobspy_signals(req.search_term, location=req.location, results_wanted=req.results_wanted)
    lead_ids = [upsert_signal_lead(None, sig) for sig in signals]
    return {"discovered": len(lead_ids), "lead_ids": lead_ids, "local_maps_mode": req.local_maps_mode}


@app.post("/api/leads/{lead_id}/enrich")
def api_enrich_lead(lead_id: str) -> dict[str, Any]:
    with get_conn() as conn:
        lead = get_lead(conn, lead_id)
        if not lead:
            raise HTTPException(status_code=404, detail="Lead not found")

    domain = lead.get("company_domain") or ""
    web_res = enrich_company(domain) if domain else {"ok": False, "summary": "", "emails_found": []}
    osint_res = run_theharvester_p0(domain) if domain else {"available": False, "emails": []}
    email = lead.get("email") or (web_res.get("emails_found") or osint_res.get("emails") or [""])[0]
    verify_res = verify_email_honest(email) if email else {"email": "", "email_status": "UNVERIFIED", "verified_by": ""}

    protected_stages = {"DRAFT_READY", "APPROVED", "SENT", "REPLIED", "BOUNCED"}
    next_stage = (
        lead["stage"]
        if lead.get("stage") in protected_stages
        else ("VERIFIED" if verify_res.get("email_status") == "VERIFIED" else "ENRICHED")
    )
    if domain or email:
        upsert_signal_lead(
            None,
            {
                **lead,
                "website_summary": web_res.get("summary") or lead.get("website_summary", ""),
                "email": verify_res.get("email", lead.get("email", "")),
                "email_status": verify_res.get("email_status", lead.get("email_status", "UNVERIFIED")),
                "is_catch_all": verify_res.get("is_catch_all", lead.get("is_catch_all", 0)),
                "verified_by": verify_res.get("verified_by", lead.get("verified_by", "")),
                "stage": next_stage,
            },
        )
    return {"lead_id": lead_id, "web": web_res, "osint": osint_res, "verification": verify_res}


@app.post("/api/dns/audit")
def api_dns_audit(req: DnsAuditReq) -> dict[str, Any]:
    try:
        return audit_sender_dns(req.domain)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"DNS audit failed: {exc}") from exc


@app.post("/api/outreach/check-slop")
@app.post("/api/humanizer/check")
def api_humanizer_check(req: HumanizerReq) -> dict[str, Any]:
    if req.auto_humanize:
        return humanize_draft(req.subject, req.body)
    return detect_slop(req.body, req.subject)


@app.get("/api/outbox")
def api_list_outbox() -> dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT d.*, l.full_name, l.title, l.company_name, l.email, l.email_status, l.icp_score, l.proof_hook
            FROM drafts d
            JOIN leads l ON l.id = d.lead_id
            ORDER BY d.created_at DESC
            """
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@app.post("/api/outbox/{lead_id}/draft")
def api_save_draft(lead_id: str, req: DraftSaveReq) -> dict[str, Any]:
    try:
        return save_or_update_draft(None, lead_id, req.subject, req.body, req.channel)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/outbox/{draft_id}/approve")
def api_approve_draft(draft_id: str) -> dict[str, Any]:
    try:
        return approve_draft(None, draft_id)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/outbox/{draft_id}/send")
async def api_send_draft(draft_id: str, req: SmtpSendReq) -> dict[str, Any]:
    try:
        return await send_email_smtp(None, draft_id, req.model_dump(), enforce_drip=req.enforce_drip)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/imap/poll")
def api_poll_imap(req: ImapPollReq) -> dict[str, Any]:
    return poll_imap_replies_and_bounces(None, req.model_dump())


@app.get("/api/settings/linkedin")
def api_get_linkedin() -> dict[str, Any]:
    return get_linkedin_policy()


@app.post("/api/settings/linkedin")
def api_set_linkedin(req: LinkedInPolicyReq) -> dict[str, Any]:
    try:
        return set_linkedin_policy(
            None,
            mode=req.mode,
            preset=req.preset,
            custom_limit=req.custom_limit,
            clear_breaker=req.clear_breaker,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/license/status")
def api_license_status() -> dict[str, Any]:
    return get_license_status()


@app.post("/api/license/activate")
@app.post("/api/ops/license")
def api_activate_license(req: LicenseReq) -> dict[str, Any]:
    try:
        return save_license(req.token)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/license/deactivate")
def api_deactivate_license() -> dict[str, Any]:
    lic = resolve_kova_home() / "license.key"
    if lic.exists():
        lic.unlink()
    return get_license_status()


@app.get("/api/workday")
def api_get_workday() -> dict[str, Any]:
    default_wd = {
        "active": True,
        "days": ["Mon", "Tue", "Wed", "Thu", "Fri"],
        "start_hour": "09:00",
        "end_hour": "18:00",
        "daily_email_cap": 30,
        "pause_on_sleep": True,
        "launch_at_login": True,
        "minimize_to_tray": True,
        "auto_backup_before_ota": True,
    }
    with get_conn() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = 'workday_config'").fetchone()
    if row:
        try:
            return {**default_wd, **json.loads(row["value"])}
        except Exception:
            pass
    return default_wd


@app.post("/api/workday")
def api_save_workday(req: WorkdayPatchReq) -> dict[str, Any]:
    cur = api_get_workday()
    updated = {**cur, **{k: v for k, v in req.model_dump().items() if v is not None}}
    with get_conn() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('workday_config', ?)",
            (json.dumps(updated),),
        )
        if req.daily_email_cap is not None:
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('smtp_daily_domain_cap', ?)",
                (str(int(req.daily_email_cap)),),
            )
        conn.commit()
    return updated


@app.post("/api/replies/{lead_id}")
def api_reply_action(lead_id: str, req: ReplyActionReq) -> dict[str, Any]:
    with get_conn() as conn:
        lead = get_lead(conn, lead_id)
        if not lead:
            raise HTTPException(status_code=404, detail="Lead not found")
        if req.resolved is not None:
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
                (f"reply_resolved_{lead_id}", "true" if req.resolved else "false"),
            )
        if req.body.strip():
            conn.execute(
                "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, 'MANUAL_REPLY_SENT', ?, ?)",
                (lead_id, json.dumps({"note": req.body.strip()[:240]}), lead.get("updated_at") or ""),
            )
        conn.commit()
    return {"ok": True, "lead_id": lead_id}


@app.post("/api/ops/backup")
def api_backup() -> dict[str, Any]:
    return create_backup_snapshot(None, label="manual")


MCP_TOOLS = [
    {
        "name": "kova_list_leads",
        "description": "List leads from local KOVA Vault.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "stage": {"type": "string"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 500, "default": 50},
            },
        },
    },
    {
        "name": "kova_get_lead",
        "description": "Fetch full structured KOVA lead record.",
        "inputSchema": {"type": "object", "properties": {"lead_id": {"type": "string"}}, "required": ["lead_id"]},
    },
    {
        "name": "kova_check_slop",
        "description": "Score subject and body with deterministic humanizer gate.",
        "inputSchema": {
            "type": "object",
            "properties": {"subject": {"type": "string"}, "body": {"type": "string"}},
            "required": ["body"],
        },
    },
    {
        "name": "kova_linkedin_action_guard",
        "description": "Check whether a LinkedIn tool is permitted under Dual-Mode policy.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "tool_name": {"type": "string"},
                "lead_id": {"type": "string"},
                "record_usage": {"type": "boolean", "default": False},
            },
            "required": ["tool_name"],
        },
    },
    {
        "name": "kova_linkedin_call",
        "description": "Execute a guarded LinkedIn action behind Dual-Mode policy.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "tool_name": {"type": "string"},
                "arguments": {"type": "object"},
                "lead_id": {"type": "string"},
                "dry_run": {"type": "boolean", "default": True},
            },
            "required": ["tool_name"],
        },
    },
    {
        "name": "kova_audit_sender_dns",
        "description": "Check Domain Shield SPF/DMARC/MX health for a sender domain.",
        "inputSchema": {"type": "object", "properties": {"domain": {"type": "string"}}, "required": ["domain"]},
    },
]


def _wrap_mcp_tool_result(data: dict[str, Any]) -> dict[str, Any]:
    return {"content": [{"type": "text", "text": json.dumps(data)}], "structuredContent": data, **data}


@app.get("/mcp/tools")
def mcp_list_tools() -> dict[str, Any]:
    return {"server": "kova-mcp", "version": ENGINE_VERSION, "tools": MCP_TOOLS}


@app.post("/mcp")
async def mcp_rpc(payload: dict[str, Any]) -> dict[str, Any]:
    req_id = payload.get("id")
    method = payload.get("method", "")
    params = payload.get("params") or {}

    if method == "initialize":
        result: Any = {
            "protocolVersion": "2024-11-05",
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "kova-mcp", "version": ENGINE_VERSION},
        }
    elif method == "tools/list":
        result = {"tools": MCP_TOOLS}
    elif method == "tools/call":
        name = params.get("name")
        args = params.get("arguments") or {}
        if not isinstance(args, dict):
            return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32602, "message": "Invalid params: arguments must be an object"}}
        try:
            if name == "kova_list_leads":
                limit_val = max(1, min(int(args.get("limit", 50)), 500))
                with get_conn() as conn:
                    data = {"leads": list_leads(conn, stage=args.get("stage"), limit=limit_val)}
                result = _wrap_mcp_tool_result(data)
            elif name == "kova_get_lead":
                with get_conn() as conn:
                    lead = get_lead(conn, str(args.get("lead_id", "")))
                    if not lead:
                        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32004, "message": "Lead not found"}}
                    result = _wrap_mcp_tool_result(to_mcp_payload(lead))
            elif name == "kova_check_slop":
                result = _wrap_mcp_tool_result(detect_slop(str(args.get("body", "")), str(args.get("subject", ""))))
            elif name == "kova_linkedin_action_guard":
                result = _wrap_mcp_tool_result(
                    check_linkedin_action_allowed(
                        None,
                        str(args.get("tool_name", "")),
                        lead_id=args.get("lead_id"),
                        record_usage=bool(args.get("record_usage", False)),
                    )
                )
            elif name == "kova_linkedin_call":
                res = await call_linkedin_mcp_tool(
                    None,
                    str(args.get("tool_name", "")),
                    dict(args.get("arguments") or {}),
                    lead_id=args.get("lead_id"),
                    dry_run=bool(args.get("dry_run", True)),
                )
                result = _wrap_mcp_tool_result(res)
            elif name == "kova_audit_sender_dns":
                result = _wrap_mcp_tool_result(audit_sender_dns(str(args.get("domain", ""))))
            else:
                return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unknown tool: {name}"}}
        except (ValueError, TypeError) as exc:
            return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32602, "message": f"Invalid params: {exc}"}}
        except PermissionError as exc:
            return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32003, "message": str(exc)}}
        except Exception as exc:
            return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32000, "message": str(exc)}}
    else:
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unsupported method: {method}"}}

    return {"jsonrpc": "2.0", "id": req_id, "result": result}


@app.get("/api/runtime/status")
def api_runtime_status():
    return get_local_runtime_status(resolve_kova_home())


@app.post("/api/runtime/provision")
def api_runtime_provision(install_optional: bool = False):
    return provision_local_engines(resolve_kova_home(), install_optional=install_optional)


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
def serve_spa(full_path: str):
    if full_path.startswith(("api/", "mcp")):
        raise HTTPException(status_code=404, detail="Not found")
    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)
    return {"status": "kova-backend-running", "ui": "frontend/dist not built yet"}
