"""Kinga detection engines (pure Python, no Django dependency).

Usage::

    from scanner.engines import analyze
    res = analyze("sms", {"text": "...", "sender": "0754..."})
    res.risk, res.verdict, res.findings
"""
from __future__ import annotations

from .apps import PERMS, AppInfo, analyze_app
from .common import Finding, Result, finalize
from .files import analyze_file
from .intel import enrich
from .messages import analyze_email, analyze_qr, analyze_sms
from .urls import analyze_link

KINDS = ("email", "sms", "link", "qr", "app", "file")


def analyze(kind: str, payload: dict, *, live: bool = False, safe_browsing_key: str = "", virustotal_key: str = "") -> Result:
    if kind == "email":
        res = analyze_email(payload["raw"])
    elif kind == "sms":
        res = analyze_sms(payload["text"], payload.get("sender", ""))
    elif kind == "link":
        res = analyze_link(payload["url"])
    elif kind == "qr":
        res = analyze_qr(payload["content"])
    elif kind == "app":
        res = analyze_app(AppInfo(**payload))
    elif kind == "file":
        res = analyze_file(payload["name"], payload["data"])
    else:
        raise ValueError(f"Unknown scan kind: {kind}")
    if live:
        enrich(res, safe_browsing_key=safe_browsing_key, virustotal_key=virustotal_key)
    return finalize(res)


__all__ = ["analyze", "KINDS", "PERMS", "AppInfo", "Finding", "Result"]
