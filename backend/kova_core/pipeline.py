"""Signal ingestion, isolated enrichment (Obscura / agent-browser / theHarvester Py3.14), DNS audit, and honest email verification."""

from __future__ import annotations

import csv
import io
import ipaddress
import json
import os
import re
import shutil
import socket
import subprocess
import uuid
from pathlib import Path
from typing import Any

import checkdmarc
import dns.resolver
import httpx
from bs4 import BeautifulSoup
from jobspy import scrape_jobs

from .db import get_conn, resolve_kova_home, utc_now_iso
from .humanizer import sanitize_untrusted_text

EMAIL_RE = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$")
TEXT_EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
HOSTNAME_RE = re.compile(r"^(?=.{1,253}$)(?!-)(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$")
DISPOSABLE_DOMAINS = frozenset(
    {"mailinator.com", "guerrillamail.com", "tempmail.com", "10minutemail.com", "yopmail.com", "trashmail.com"}
)
ROLE_LOCAL_PARTS = frozenset({"info", "support", "sales", "admin", "contact", "hello", "careers", "jobs", "noreply"})


def _validate_public_domain(domain: str) -> str:
    """Strictly validate a public FQDN to block SSRF private IPs and CLI argument injection."""
    raw = (domain or "").strip().lower()
    if not raw:
        raise ValueError("Domain must be non-empty.")
    raw = re.sub(r"^https?://", "", raw)
    host = raw.split("/", 1)[0].split("?", 1)[0].split("#", 1)[0].split(":", 1)[0].strip()
    if not host or host.startswith("-") or any(c.isspace() for c in host):
        raise ValueError(f"Invalid or unsafe domain/argument: '{domain}'")
    if host in {"localhost", "localhost.localdomain"} or host.endswith(".local") or host.endswith(".internal"):
        raise ValueError(f"SSRF blocked: private/local hostname '{host}' is not allowed.")
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved:
            raise ValueError(f"SSRF blocked: non-public IP '{host}' is not allowed.")
        raise ValueError(f"Direct IP target '{host}' is not allowed; provide a public domain name.")
    except ValueError as exc:
        if "SSRF blocked" in str(exc) or "Direct IP target" in str(exc):
            raise
    if not HOSTNAME_RE.match(host):
        raise ValueError(f"Invalid public domain format: '{host}'")
    return host


def _find_bin(name: str, kova_home: Path | str | None = None) -> Path | None:
    root = resolve_kova_home(kova_home)
    for candidate_name in (f"{name}.exe", name):
        path = root / "bin" / candidate_name
        if path.is_file():
            return path
    which_path = shutil.which(name)
    return Path(which_path) if which_path else None


def fetch_jobspy_signals(
    search_term: str,
    location: str = "Remote",
    site_names: list[str] | None = None,
    results_wanted: int = 10,
) -> list[dict[str, Any]]:
    """Query JobSpy hiring boards and normalize results into KOVA signal dicts."""
    sites = site_names or ["indeed"]
    df = scrape_jobs(
        site_name=sites,
        search_term=search_term,
        location=location,
        results_wanted=max(1, min(int(results_wanted), 100)),
    )
    if df is None or getattr(df, "empty", True):
        return []

    signals: list[dict[str, Any]] = []
    for row in df.to_dict(orient="records"):
        company = str(row.get("company") or "").strip()
        title = str(row.get("title") or "").strip()
        site = str(row.get("site") or sites[0]).strip()
        if not company and not title:
            continue
        desc = sanitize_untrusted_text(str(row.get("description") or ""), max_chars=280)["clean_text"]
        signals.append(
            {
                "company_name": company or "Unknown Company",
                "company_domain": "",
                "signal_source": f"JobSpy ({site.title()})",
                "proof_hook": f"Hiring '{title}' — {desc[:120]}" if desc else f"Hiring '{title}'",
                "location": str(row.get("location") or location).strip(),
                "job_url": str(row.get("job_url") or "").strip(),
            }
        )
    return signals


def upsert_signal_lead(kova_home: Path | str | None, data: dict[str, Any]) -> str:
    """Insert or update a lead/signal record inside kova.db without dropping enriched fields."""
    now = utc_now_iso()
    lead_id = data.get("id") or f"kova_ld_{uuid.uuid4().hex[:12]}"
    with get_conn(kova_home) as conn:
        conn.execute(
            """
            INSERT INTO leads (
                id, full_name, title, tenure, location, linkedin_url, recent_activity,
                company_name, company_domain, company_size, website_summary,
                signal_source, proof_hook, osint_pattern,
                email, email_status, is_catch_all, verified_by, sender_dns_health,
                icp_score, stage, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                full_name=excluded.full_name,
                title=excluded.title,
                tenure=excluded.tenure,
                location=excluded.location,
                linkedin_url=excluded.linkedin_url,
                recent_activity=excluded.recent_activity,
                company_name=excluded.company_name,
                company_domain=excluded.company_domain,
                company_size=excluded.company_size,
                website_summary=excluded.website_summary,
                proof_hook=excluded.proof_hook,
                osint_pattern=excluded.osint_pattern,
                email=excluded.email,
                email_status=excluded.email_status,
                is_catch_all=excluded.is_catch_all,
                verified_by=excluded.verified_by,
                sender_dns_health=excluded.sender_dns_health,
                icp_score=excluded.icp_score,
                stage=excluded.stage,
                updated_at=excluded.updated_at
            """,
            (
                lead_id,
                str(data.get("full_name") or "Target Decision Maker"),
                str(data.get("title") or ""),
                str(data.get("tenure") or ""),
                str(data.get("location") or ""),
                str(data.get("linkedin_url") or ""),
                str(data.get("recent_activity") or ""),
                str(data.get("company_name") or ""),
                str(data.get("company_domain") or ""),
                str(data.get("company_size") or ""),
                str(data.get("website_summary") or ""),
                str(data.get("signal_source") or "Manual"),
                str(data.get("proof_hook") or ""),
                str(data.get("osint_pattern") or ""),
                str(data.get("email") or ""),
                str(data.get("email_status") or "UNVERIFIED"),
                int(bool(data.get("is_catch_all", False))),
                str(data.get("verified_by") or ""),
                str(data.get("sender_dns_health") or "UNKNOWN"),
                int(data.get("icp_score", 70)),
                str(data.get("stage") or "SIGNAL"),
                now,
                now,
            ),
        )
        conn.execute(
            "INSERT INTO events (lead_id, event_type, detail, created_at) VALUES (?, ?, ?, ?)",
            (lead_id, "SIGNAL_INGESTED", json.dumps({"source": data.get("signal_source", "Manual")}), now),
        )
        conn.commit()
    return lead_id


def import_csv_leads(kova_home: Path | str | None, csv_text: str) -> dict[str, Any]:
    """Import CSV prospect rows into kova.db safely with email/(name+company) deduplication."""
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    imported_ids: list[str] = []
    updated_count = 0
    for row in reader:
        norm = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
        full_name = norm.get("full_name") or norm.get("name") or ""
        company = norm.get("company_name") or norm.get("company") or ""
        email = norm.get("email", "").lower()
        if not full_name and not company:
            continue

        existing_id: str | None = None
        existing_row: dict[str, Any] = {}
        with get_conn(kova_home) as conn:
            found = None
            if email:
                found = conn.execute("SELECT * FROM leads WHERE lower(email) = ? LIMIT 1", (email,)).fetchone()
            if found is None and full_name and company:
                found = conn.execute(
                    "SELECT * FROM leads WHERE lower(full_name) = ? AND lower(company_name) = ? LIMIT 1",
                    (full_name.lower(), company.lower()),
                ).fetchone()
            if found is not None:
                existing_id = found["id"]
                existing_row = dict(found)

        payload: dict[str, Any] = {
            **existing_row,
            "full_name": full_name or existing_row.get("full_name") or "Unknown Contact",
            "title": norm.get("title") or existing_row.get("title", ""),
            "company_name": company or existing_row.get("company_name", ""),
            "company_domain": norm.get("company_domain") or norm.get("domain") or existing_row.get("company_domain", ""),
            "email": email or existing_row.get("email", ""),
            "linkedin_url": norm.get("linkedin_url") or norm.get("linkedin") or existing_row.get("linkedin_url", ""),
            "proof_hook": norm.get("proof_hook") or norm.get("signal") or existing_row.get("proof_hook") or "Imported prospect list",
            "signal_source": existing_row.get("signal_source") or "CSV Import",
            "icp_score": int(norm["icp_score"]) if norm.get("icp_score", "").isdigit() else int(existing_row.get("icp_score", 75)),
        }
        if existing_id:
            payload["id"] = existing_id
            updated_count += 1

        lead_id = upsert_signal_lead(kova_home, payload)
        imported_ids.append(lead_id)
    return {
        "imported_count": len(imported_ids) - updated_count,
        "updated_count": updated_count,
        "total_processed": len(imported_ids),
        "lead_ids": imported_ids,
    }


def enrich_company(domain: str, kova_home: Path | str | None = None) -> dict[str, Any]:
    """2-Tier web enrichment: Obscura fetch (Tier-1) -> agent-browser (Tier-2) -> httpx fallback, SSRF-guarded."""
    try:
        clean_domain = _validate_public_domain(domain)
    except ValueError as exc:
        return {
            "domain": domain,
            "engine": "blocked",
            "ok": False,
            "error": str(exc),
            "summary": "",
            "emails_found": [],
            "injection_flags": [],
        }

    url = f"https://{clean_domain}"
    obscura_bin = _find_bin("obscura", kova_home)
    agent_browser_bin = _find_bin("agent-browser", kova_home)
    raw_content = ""
    engine = "httpx_bs4"

    # Tier 1: Obscura Rust headless browser (`obscura fetch <url> --stealth --dump markdown`)
    if obscura_bin:
        try:
            proc = subprocess.run(
                [str(obscura_bin), "fetch", url, "--stealth", "--dump", "markdown"],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                raw_content = proc.stdout
                engine = "obscura_bin"
        except Exception:
            pass

    # Tier 2: vercel-labs/agent-browser fallback for heavy JS SPAs
    if not raw_content and agent_browser_bin:
        try:
            subprocess.run(
                [str(agent_browser_bin), "--session", "kova-web", "open", url],
                capture_output=True,
                text=True,
                timeout=20,
                check=False,
            )
            snap = subprocess.run(
                [str(agent_browser_bin), "--session", "kova-web", "snapshot", "-c", "-u"],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if snap.returncode == 0 and snap.stdout.strip():
                raw_content = snap.stdout
                engine = "agent_browser_fallback"
        except Exception:
            pass

    # Tier 3: Lightweight httpx fallback
    if not raw_content:
        try:
            with httpx.Client(follow_redirects=True, timeout=8.0, headers={"User-Agent": "KOVA-Local/1.0"}) as client:
                resp = client.get(url)
                resp.raise_for_status()
                raw_content = resp.text
        except Exception as exc:
            return {
                "domain": clean_domain,
                "engine": engine,
                "ok": False,
                "error": str(exc),
                "summary": "",
                "emails_found": [],
                "injection_flags": [],
            }

    sanitized = sanitize_untrusted_text(raw_content, max_chars=2500)
    emails = sorted(set(TEXT_EMAIL_RE.findall(raw_content)))[:10]
    title_text = ""
    if "<title" in raw_content.lower():
        soup = BeautifulSoup(raw_content, "html.parser")
        if soup.title and soup.title.string:
            title_text = soup.title.string.strip()

    return {
        "domain": clean_domain,
        "engine": engine,
        "ok": True,
        "title": title_text,
        "summary": sanitized["clean_text"][:500],
        "emails_found": emails,
        "injection_flags": sanitized["injection_flags"],
    }


def _find_theharvester_py314(kova_home: Path | str | None = None) -> Path | None:
    root = resolve_kova_home(kova_home)
    for rel in (
        "runtimes/py314/Scripts/theHarvester.exe",
        "runtimes/py314/bin/theHarvester",
        "runtimes/py314/Scripts/python.exe",
        "runtimes/py314/bin/python",
    ):
        cand = root / rel
        if cand.is_file():
            return cand
    return None


def run_theharvester_p0(domain: str, kova_home: Path | str | None = None) -> dict[str, Any]:
    """Run GPL-2.0 theHarvester strictly as an isolated Python 3.14 subprocess (zero Python import)."""
    try:
        clean_domain = _validate_public_domain(domain)
    except ValueError as exc:
        return {"available": False, "status": "INVALID_DOMAIN", "domain": domain, "emails": [], "error": str(exc)}

    exe = _find_theharvester_py314(kova_home)
    if not exe:
        return {"available": False, "status": "NOT_INSTALLED", "domain": clean_domain, "emails": []}

    cmd = (
        [str(exe), "-m", "theHarvester", "-d", clean_domain, "-b", "crtsh,duckduckgo"]
        if "python" in exe.name.lower()
        else [str(exe), "-d", clean_domain, "-b", "crtsh,duckduckgo"]
    )
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=45, check=False)
        emails = sorted({e.lower() for e in TEXT_EMAIL_RE.findall(proc.stdout) if clean_domain.lower() in e.lower()})
        return {
            "available": True,
            "status": "OK" if proc.returncode == 0 else "PARTIAL",
            "domain": clean_domain,
            "emails": emails,
        }
    except Exception as exc:
        return {"available": True, "status": "ERROR", "domain": clean_domain, "emails": [], "error": str(exc)}


def audit_sender_dns(domain: str) -> dict[str, Any]:
    """Run checkdmarc SPF, DMARC, and MX pre-flight check on a sender domain."""
    clean_domain = _validate_public_domain(domain)
    raw = checkdmarc.check_domains([clean_domain], check_mx_tls=False, timeout=4.0)
    entry = raw[0] if isinstance(raw, list) and raw else raw
    if not isinstance(entry, dict):
        entry = dict(entry)

    spf = entry.get("spf") or {}
    dmarc = entry.get("dmarc") or {}
    mx = entry.get("mx") or {}
    spf_ok = bool(spf.get("valid", False))
    dmarc_ok = bool(dmarc.get("valid", False))
    mx_hosts = [h.get("hostname", "") for h in (mx.get("hosts") or []) if isinstance(h, dict)]
    mx_ok = len(mx_hosts) > 0

    if spf_ok and dmarc_ok and mx_ok:
        status = "PASS (checkdmarc SPF + DMARC)"
    elif mx_ok and (spf_ok or dmarc_ok):
        status = "WARN (partial SPF/DMARC)"
    else:
        status = "FAIL (missing SPF/DMARC/MX)"

    return {
        "domain": clean_domain,
        "spf_valid": spf_ok,
        "dmarc_valid": dmarc_ok,
        "mx_hosts": mx_hosts,
        "status": status,
    }


def _check_port25(mx_host: str, timeout: float = 2.0) -> bool:
    try:
        with socket.create_connection((mx_host, 25), timeout=timeout):
            return True
    except OSError:
        return False


def _resolve_mx(domain: str) -> list[str]:
    try:
        answers = dns.resolver.resolve(domain, "MX", lifetime=3.0)
        return sorted((str(r.exchange).rstrip(".") for r in answers))
    except Exception:
        return []


def verify_email_honest(email: str, kova_home: Path | str | None = None) -> dict[str, Any]:
    """Verify email via Reacher CLI/HTTP when reachable; never fake SMTP pass when Port 25 is blocked."""
    addr = (email or "").strip().lower()
    if not EMAIL_RE.match(addr):
        return {"email": addr, "email_status": "INVALID_SYNTAX", "is_catch_all": False, "verified_by": "syntax_check"}

    local, domain = addr.split("@", 1)
    if domain in DISPOSABLE_DOMAINS:
        return {"email": addr, "email_status": "DISPOSABLE", "is_catch_all": False, "verified_by": "disposable_list"}

    is_role = local in ROLE_LOCAL_PARTS
    reacher_url = os.environ.get("KOVA_REACHER_URL", "").strip()
    reacher_bin = _find_bin("reacher", kova_home)

    if reacher_url:
        try:
            with httpx.Client(timeout=10.0) as client:
                r = client.post(f"{reacher_url.rstrip('/')}/v0/check_email", json={"to_email": addr})
                r.raise_for_status()
                data = r.json()
                smtp = data.get("smtp") or {}
                reach = str(data.get("is_reachable", "unknown")).upper()
                if smtp.get("is_deliverable"):
                    return {
                        "email": addr,
                        "email_status": "VERIFIED",
                        "is_catch_all": bool(smtp.get("is_catch_all", False)),
                        "is_role": is_role,
                        "verified_by": "reacher_smtp",
                    }
                if reach in {"INVALID"}:
                    return {
                        "email": addr,
                        "email_status": "UNDELIVERABLE",
                        "is_catch_all": bool(smtp.get("is_catch_all", False)),
                        "is_role": is_role,
                        "verified_by": "reacher_smtp",
                    }
        except Exception:
            pass

    if reacher_bin:
        try:
            proc = subprocess.run([str(reacher_bin), addr], capture_output=True, text=True, timeout=12, check=False)
            if proc.returncode == 0 and proc.stdout.strip().startswith("{"):
                data = json.loads(proc.stdout)
                smtp = data.get("smtp") or {}
                if smtp.get("can_connect_smtp") and smtp.get("is_deliverable"):
                    return {
                        "email": addr,
                        "email_status": "VERIFIED",
                        "is_catch_all": bool(smtp.get("is_catch_all", False)),
                        "is_role": is_role,
                        "verified_by": "reacher_smtp",
                    }
        except Exception:
            pass

    mx_hosts = _resolve_mx(domain)
    if not mx_hosts:
        return {"email": addr, "email_status": "NO_MX_RECORD", "is_catch_all": False, "verified_by": "dns_mx"}

    port25_open = _check_port25(mx_hosts[0])
    return {
        "email": addr,
        "email_status": "MX_SYNTAX_ONLY",
        "is_catch_all": False,
        "is_role": is_role,
        "mx_hosts": mx_hosts,
        "port25_open": port25_open,
        "verified_by": "dns_mx_port25_blocked" if not port25_open else "dns_mx_only",
    }
