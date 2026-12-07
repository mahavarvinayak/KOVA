"""Signal ingestion, isolated enrichment (Obscura / theHarvester Py3.14), DNS audit, and honest email verification."""

from __future__ import annotations

import csv
import io
import json
import os
import re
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
DISPOSABLE_DOMAINS = frozenset(
    {"mailinator.com", "guerrillamail.com", "tempmail.com", "10minutemail.com", "yopmail.com", "trashmail.com"}
)
ROLE_LOCAL_PARTS = frozenset({"info", "support", "sales", "admin", "contact", "hello", "careers", "jobs", "noreply"})


def _find_bin(name: str, kova_home: Path | str | None = None) -> Path | None:
    root = resolve_kova_home(kova_home)
    for candidate_name in (f"{name}.exe", name):
        path = root / "bin" / candidate_name
        if path.is_file():
            return path
    return None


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
        results_wanted=results_wanted,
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
    """Insert or update a lead/signal record inside kova.db and log an event."""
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
                company_name=excluded.company_name,
                company_domain=excluded.company_domain,
                website_summary=excluded.website_summary,
                proof_hook=excluded.proof_hook,
                email=excluded.email,
                email_status=excluded.email_status,
                verified_by=excluded.verified_by,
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
    """Import CSV prospect rows into kova.db safely."""
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    imported_ids: list[str] = []
    for row in reader:
        norm = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
        full_name = norm.get("full_name") or norm.get("name") or ""
        company = norm.get("company_name") or norm.get("company") or ""
        if not full_name and not company:
            continue
        lead_id = upsert_signal_lead(
            kova_home,
            {
                "full_name": full_name or "Unknown Contact",
                "title": norm.get("title", ""),
                "company_name": company,
                "company_domain": norm.get("company_domain") or norm.get("domain") or "",
                "email": norm.get("email", ""),
                "linkedin_url": norm.get("linkedin_url") or norm.get("linkedin") or "",
                "proof_hook": norm.get("proof_hook") or norm.get("signal") or "Imported prospect list",
                "signal_source": "CSV Import",
                "icp_score": int(norm["icp_score"]) if norm.get("icp_score", "").isdigit() else 75,
            },
        )
        imported_ids.append(lead_id)
    return {"imported_count": len(imported_ids), "lead_ids": imported_ids}


def enrich_company(domain: str, kova_home: Path | str | None = None) -> dict[str, Any]:
    """Fetch company site via ~/.kova/bin/obscura if installed, else httpx + untrusted sanitizer."""
    clean_domain = re.sub(r"^https?://", "", domain.strip()).split("/")[0]
    url = f"https://{clean_domain}"
    obscura_bin = _find_bin("obscura", kova_home)
    raw_html = ""
    engine = "httpx_bs4"

    if obscura_bin:
        try:
            proc = subprocess.run(
                [str(obscura_bin), "--stealth", url],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                raw_html = proc.stdout
                engine = "obscura_bin"
        except Exception:
            pass

    if not raw_html:
        try:
            with httpx.Client(follow_redirects=True, timeout=8.0, headers={"User-Agent": "KOVA-Local/1.0"}) as client:
                resp = client.get(url)
                resp.raise_for_status()
                raw_html = resp.text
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

    sanitized = sanitize_untrusted_text(raw_html, max_chars=2500)
    emails = sorted(set(TEXT_EMAIL_RE.findall(raw_html)))[:10]
    title_text = ""
    if "<title" in raw_html.lower():
        soup = BeautifulSoup(raw_html, "html.parser")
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
    clean_domain = re.sub(r"^https?://", "", domain.strip()).split("/")[0]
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
    clean_domain = re.sub(r"^https?://", "", domain.strip()).split("/")[0]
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
    addr = email.strip().lower()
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
    # Honest status: never report full SMTP mailbox verification when Port 25 is blocked.
    return {
        "email": addr,
        "email_status": "MX_SYNTAX_ONLY",
        "is_catch_all": False,
        "is_role": is_role,
        "mx_hosts": mx_hosts,
        "port25_open": port25_open,
        "verified_by": "dns_mx_port25_blocked" if not port25_open else "dns_mx_only",
    }
