"""FastAPI REST server, unified /mcp JSON-RPC gateway, and static frontend host."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import ENGINE_VERSION
from .db import export_leads_csv, get_conn, get_lead, init_db, list_leads, resolve_kova_home, to_mcp_payload
from .humanizer import detect_slop, humanize_draft
from .ops import create_backup_snapshot, get_license_status, save_license
from .outreach import (
    approve_draft,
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
    allow_origins=[
        "http://127.0.0.1:8420",
        "http://localhost:8420",
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


class CsvImportReq(BaseModel):
    csv_text: str


class SignalsRunReq(BaseModel):
    search_term: str
    location: str = "Remote"
    results_wanted: int = 10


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


class SmtpSendReq(BaseModel):
    host: str
    port: int = 587
    username: str
    password: str
    in_reply_to: str | None = None


class ImapPollReq(BaseModel):
    host: str
    port: int = 993
    username: str
    password: str
    folder: str = "INBOX"


class LicenseReq(BaseModel):
    token: str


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
        "license": get_license_status(),
        "linkedin": get_linkedin_policy(),
        "stage_counts": counts,
        "outbox_pending": int(outbox_pending),
    }


@app.get("/api/leads")
def api_list_leads(stage: str | None = None, limit: int = 100) -> dict[str, Any]:
    with get_conn() as conn:
        items = list_leads(conn, stage=stage, limit=limit)
    return {"count": len(items), "leads": items}


@app.get("/api/leads/{lead_id}")
def api_get_lead(lead_id: str) -> dict[str, Any]:
    with get_conn() as conn:
        lead = get_lead(conn, lead_id)
        if not lead:
            raise HTTPException(status_code=404, detail="Lead not found")
        return {"lead": lead, "mcp_payload": to_mcp_payload(lead)}


@app.post("/api/leads/import-csv")
def api_import_csv(req: CsvImportReq) -> dict[str, Any]:
    return import_csv_leads(None, req.csv_text)


@app.post("/api/signals/run")
def api_run_signals(req: SignalsRunReq) -> dict[str, Any]:
    signals = fetch_jobspy_signals(req.search_term, location=req.location, results_wanted=req.results_wanted)
    lead_ids = [upsert_signal_lead(None, sig) for sig in signals]
    return {"discovered": len(lead_ids), "lead_ids": lead_ids}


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
    return audit_sender_dns(req.domain)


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
            SELECT d.*, l.full_name, l.title, l.company_name, l.email, l.email_status, l.icp_score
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
        return await send_email_smtp(None, draft_id, req.model_dump())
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


@app.get("/api/export.csv")
def api_export_csv(stage: str | None = None) -> Response:
    with get_conn() as conn:
        csv_data = export_leads_csv(conn, stage=stage)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="kova_leads.csv"'},
    )


@app.post("/api/ops/license")
def api_activate_license(req: LicenseReq) -> dict[str, Any]:
    try:
        return save_license(req.token)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/ops/backup")
def api_backup() -> dict[str, Any]:
    return create_backup_snapshot(None, label="manual")


MCP_TOOLS = [
    {"name": "kova_list_leads", "description": "List leads from local KOVA SQLite WAL store."},
    {"name": "kova_get_lead", "description": "Fetch full KOVA /mcp structured record for a lead_id."},
    {"name": "kova_check_slop", "description": "Score subject and body with deterministic humanizer gate."},
    {"name": "kova_linkedin_action_guard", "description": "Check whether a LinkedIn tool is permitted under Dual-Mode policy."},
    {"name": "kova_audit_sender_dns", "description": "Check SPF/DMARC/MX health for a sender domain."},
]


@app.get("/mcp/tools")
def mcp_list_tools() -> dict[str, Any]:
    return {"server": "kova-mcp", "version": ENGINE_VERSION, "tools": MCP_TOOLS}


@app.post("/mcp")
def mcp_rpc(payload: dict[str, Any]) -> dict[str, Any]:
    req_id = payload.get("id")
    method = payload.get("method", "")
    params = payload.get("params") or {}

    if method == "initialize":
        result: Any = {"protocolVersion": "2024-11-05", "serverInfo": {"name": "kova-mcp", "version": ENGINE_VERSION}}
    elif method == "tools/list":
        result = {"tools": MCP_TOOLS}
    elif method == "tools/call":
        name = params.get("name")
        args = params.get("arguments") or {}
        if name == "kova_list_leads":
            with get_conn() as conn:
                result = {"leads": list_leads(conn, stage=args.get("stage"), limit=int(args.get("limit", 50)))}
        elif name == "kova_get_lead":
            with get_conn() as conn:
                lead = get_lead(conn, str(args.get("lead_id", "")))
                if not lead:
                    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32004, "message": "Lead not found"}}
                result = to_mcp_payload(lead)
        elif name == "kova_check_slop":
            result = detect_slop(str(args.get("body", "")), str(args.get("subject", "")))
        elif name == "kova_linkedin_action_guard":
            result = check_linkedin_action_allowed(
                None,
                str(args.get("tool_name", "")),
                lead_id=args.get("lead_id"),
                record_usage=bool(args.get("record_usage", False)),
            )
        elif name == "kova_audit_sender_dns":
            result = audit_sender_dns(str(args.get("domain", "")))
        else:
            return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unknown tool: {name}"}}
    else:
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unsupported method: {method}"}}

    return {"jsonrpc": "2.0", "id": req_id, "result": result}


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
    return {"status": "kova-backend-running", "ui": "frontend/dist not built yet (Phase 4)"}
