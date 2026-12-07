"""Untrusted web content sanitization and deterministic anti-slop scoring/cleanup."""

from __future__ import annotations

import re
from typing import Any

from bs4 import BeautifulSoup, Comment

INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.I),
    re.compile(r"disregard\s+(all\s+)?(prior|above|previous)", re.I),
    re.compile(r"(system\s*prompt|developer\s*message)\s*:", re.I),
    re.compile(r"you\s+are\s+now\s+(in\s+)?(developer|admin|jailbreak)\s+mode", re.I),
    re.compile(r"<\|im_(start|end)\|>", re.I),
    re.compile(r"(reveal|exfiltrate|print)\s+(the\s+)?(api\s*key|env|secret|password)", re.I),
    re.compile(r"(run|execute)\s+(shell|powershell|bash|cmd)\s+command", re.I),
)

BANNED_SLOP_PHRASES: tuple[str, ...] = (
    "hope this finds you well",
    "hope this email finds you",
    "i hope you are doing well",
    "delve into",
    "rich tapestry",
    "testament to",
    "synergy",
    "game-changer",
    "game changer",
    "revolutionize",
    "unlock exponential",
    "supercharge",
    "cutting-edge",
    "leverage our",
    "circle back",
    "touch base",
    "excited to reach out",
    "to whom it may concern",
    "dear sir/madam",
)

ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\ufeff]")
HTML_OR_PIXEL_RE = re.compile(r"(<img\b|<script\b|1x1|utm_[a-z]+=)", re.I)


def sanitize_untrusted_text(raw_content: str, max_chars: int = 4000) -> dict[str, Any]:
    """Strip unsafe HTML/hidden elements and redact prompt-injection attempts."""
    text = ZERO_WIDTH_RE.sub("", raw_content or "")
    flags: list[str] = []
    if "<" in text and ">" in text:
        soup = BeautifulSoup(text, "html.parser")
        for tag in soup(["script", "style", "noscript", "iframe", "svg"]):
            tag.decompose()
        for comment in soup.find_all(string=lambda s: isinstance(s, Comment)):
            if any(p.search(str(comment)) for p in INJECTION_PATTERNS):
                flags.append("html_comment_injection")
            comment.extract()
        for hidden in soup.select("[style*='display:none'], [style*='display: none'], [hidden]"):
            if any(p.search(hidden.get_text(" ", strip=True)) for p in INJECTION_PATTERNS):
                flags.append("hidden_dom_injection")
            hidden.decompose()
        text = soup.get_text(" ", strip=True)

    text = re.sub(r"\s+", " ", text).strip()
    for pat in INJECTION_PATTERNS:
        if pat.search(text):
            flags.append(pat.pattern)
            text = pat.sub("[REDACTED_UNTRUSTED_DIRECTIVE]", text)

    return {
        "clean_text": text[:max_chars],
        "injection_flags": flags,
        "was_sanitized": bool(flags),
    }


def detect_slop(body: str, subject: str = "") -> dict[str, Any]:
    """Deterministic anti-slop gate returning 0-100 human_score and matched flags."""
    combined = f"{subject}\n{body}".strip()
    lower = combined.lower()
    score = 100
    flags: list[str] = []

    for phrase in BANNED_SLOP_PHRASES:
        if phrase in lower:
            flags.append(f"cliche:{phrase}")
            score -= 12

    if HTML_OR_PIXEL_RE.search(combined):
        flags.append("tracking_or_html")
        score -= 20

    em_dashes = combined.count("—")
    if em_dashes > 1:
        flags.append(f"excess_em_dash:{em_dashes}")
        score -= 8 * (em_dashes - 1)

    exclamations = combined.count("!")
    if exclamations > 1:
        flags.append(f"excess_exclamation:{exclamations}")
        score -= 6 * (exclamations - 1)

    word_count = len(body.split())
    if word_count > 140:
        flags.append(f"wordy:{word_count}_words")
        score -= 10
    elif word_count < 8:
        flags.append("too_short")
        score -= 15

    shouting = re.findall(r"\b[A-Z]{4,}\b", body)
    # Ignore common legitimate acronyms (AI, SaaS, API, CFO, CTO, CEO, React, etc.)
    allowed_acronyms = {"API", "APIS", "SAAS", "B2B", "SMTP", "IMAP", "SPF", "DMARC", "HTML"}
    hype_caps = [w for w in shouting if w not in allowed_acronyms]
    if len(hype_caps) >= 3:
        flags.append(f"all_caps_hype:{','.join(hype_caps[:3])}")
        score -= 10

    score = max(0, min(100, score))
    passed = score >= 75 and len(flags) == 0
    verdict = f"{score}/100 ({'PASS' if passed else 'NEEDS_EDIT'} - {len(flags)} slop triggers)"
    return {
        "human_score": score,
        "passed": passed,
        "slop_flags": flags,
        "verdict": verdict,
    }


def humanize_draft(subject: str, body: str) -> dict[str, Any]:
    """Deterministically clean common AI-slop artifacts and re-score."""
    before = detect_slop(body, subject)
    clean_subj = re.sub(r"<[^>]+>", "", subject or "").strip()
    clean_body = re.sub(r"<[^>]+>", "", body or "")
    clean_body = re.sub(r"[?&]utm_[a-z_]+=[^\s&]+", "", clean_body, flags=re.I)

    for opener in (
        r"i hope this (email )?finds you well[\.,!\s]*",
        r"hope you are doing well[\.,!\s]*",
        r"to whom it may concern[\.,:\s]*",
        r"dear sir/madam[\.,:\s]*",
    ):
        clean_body = re.sub(opener, "", clean_body, flags=re.I)

    # Keep at most 1 em-dash (first one); convert subsequent em-dashes to commas.
    parts = clean_body.split("—")
    if len(parts) > 2:
        clean_body = parts[0] + "—" + ", ".join(p.strip(" ,") for p in parts[1:])

    clean_body = re.sub(r"!{2,}", ".", clean_body)
    clean_body = re.sub(r"\s{2,}", " ", clean_body).strip()
    after = detect_slop(clean_body, clean_subj)

    return {
        "subject": clean_subj,
        "body": clean_body,
        "before_score": before["human_score"],
        "after_score": after["human_score"],
        "human_score": after["human_score"],
        "slop_flags": after["slop_flags"],
        "passed": after["passed"],
        "verdict": after["verdict"],
    }
