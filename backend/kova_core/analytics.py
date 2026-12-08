"""Live SQLite WAL statistical analytics for KOVA Command Desk charts, funnel, and activity feed."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from .db import get_conn


def get_analytics(kova_home: Path | str | None = None, range_days: int = 30) -> dict[str, Any]:
    days = max(7, min(int(range_days), 90))
    now_dt = datetime.now(timezone.utc)
    cutoff_iso = (now_dt - timedelta(days=days)).replace(microsecond=0).isoformat()

    with get_conn(kova_home) as conn:
        leads = [dict(r) for r in conn.execute("SELECT * FROM leads").fetchall()]
        events = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM events WHERE created_at >= ? ORDER BY created_at DESC LIMIT 200",
                (cutoff_iso,),
            ).fetchall()
        ]
        pending_outbox = conn.execute(
            "SELECT COUNT(*) FROM drafts WHERE approval_status = 'PENDING_HUMAN_APPROVAL'"
        ).fetchone()[0]

    total = len(leads)
    verified = sum(1 for l in leads if l["email_status"] == "VERIFIED")
    drafted = sum(1 for l in leads if l["stage"] in {"DRAFT_READY", "APPROVED", "SENT", "REPLIED"})
    sent = sum(1 for l in leads if l["stage"] in {"SENT", "REPLIED", "BOUNCED"})
    replied = sum(1 for l in leads if l["stage"] == "REPLIED")
    bounced = sum(1 for l in leads if l["stage"] == "BOUNCED")
    avg_icp = round(sum(int(l["icp_score"]) for l in leads) / total) if total else 0

    reply_rate = round((replied / sent) * 100, 1) if sent else 0.0
    bounce_rate = round((bounced / sent) * 100, 1) if sent else 0.0
    deliverability = round(max(0.0, 100.0 - bounce_rate), 1)

    # Build daily time series for the last N buckets (14 buckets for clean chart rhythm)
    buckets = 14 if days >= 14 else days
    step = max(1, days // buckets)
    series: list[dict[str, Any]] = []
    for i in range(buckets - 1, -1, -1):
        day_end = now_dt - timedelta(days=i * step)
        day_start = day_end - timedelta(days=step)
        label = day_end.strftime("%b %d")
        s_iso, e_iso = day_start.isoformat(), day_end.isoformat()
        v_cnt = sum(1 for l in leads if s_iso <= l["created_at"] <= e_iso and l["email_status"] == "VERIFIED")
        s_cnt = sum(1 for l in leads if s_iso <= l["created_at"] <= e_iso)
        r_cnt = sum(1 for l in leads if s_iso <= l["updated_at"] <= e_iso and l["stage"] == "REPLIED")
        series.append({"label": label, "signals": s_cnt, "verified": v_cnt, "replied": r_cnt})

    # Funnel stages
    base = max(total, 1)
    funnel = [
        {"stage": "Discovered Signals", "count": total, "pct": 100.0},
        {"stage": "Verified Contacts", "count": verified, "pct": round((verified / base) * 100, 1)},
        {"stage": "Drafted & Scored", "count": drafted, "pct": round((drafted / base) * 100, 1)},
        {"stage": "Sent Outbound", "count": sent, "pct": round((sent / base) * 100, 1)},
        {"stage": "Replies & Meetings", "count": replied, "pct": round((replied / base) * 100, 1)},
    ]

    # Source attribution
    sources: dict[str, int] = {}
    for l in leads:
        src = l.get("signal_source") or "Direct"
        if "jobspy" in src.lower() or "hiring" in src.lower():
            bucket = "Hiring Radar"
        elif "map" in src.lower() or "local" in src.lower():
            bucket = "Local Maps"
        elif "csv" in src.lower():
            bucket = "CSV Import"
        else:
            bucket = "Direct"
        sources[bucket] = sources.get(bucket, 0) + 1

    # Recent movements feed
    lead_map = {l["id"]: l for l in leads}
    movements: list[dict[str, Any]] = []
    for ev in events[:12]:
        ld = lead_map.get(ev.get("lead_id") or "")
        try:
            det = json.loads(ev.get("detail") or "{}")
        except Exception:
            det = {}
        movements.append(
            {
                "id": ev["id"],
                "event_type": ev["event_type"],
                "company": ld["company_name"] if ld else "System",
                "person": ld["full_name"] if ld else "KOVA Engine",
                "summary": det.get("note") or det.get("reason") or ev["event_type"].replace("_", " ").title(),
                "created_at": ev["created_at"],
            }
        )

    return {
        "range_days": days,
        "kpis": {
            "total_leads": total,
            "verified_leads": verified,
            "pending_outbox": int(pending_outbox),
            "sent_outbound": sent,
            "replied_meetings": replied,
            "reply_rate_pct": reply_rate,
            "bounce_rate_pct": bounce_rate,
            "deliverability_pct": deliverability,
            "avg_icp_score": avg_icp,
        },
        "series": series,
        "funnel": funnel,
        "source_attribution": [{"source": k, "count": v} for k, v in sorted(sources.items(), key=lambda x: -x[1])],
        "recent_movements": movements,
    }
