"""Optional live threat-intelligence lookups.

All calls are best-effort: short timeouts, any failure is ignored, and nothing
runs unless the caller asks for ``live`` checks. Keys come from settings/env:

* RDAP (domain age)            — free, no key
* Google Safe Browsing v4      — GOOGLE_SAFE_BROWSING_KEY
* VirusTotal v3 (URL + file)   — VIRUSTOTAL_API_KEY
"""
from __future__ import annotations

import base64
import json
import logging
import urllib.error
import urllib.request
from datetime import datetime, timezone

from .common import F, Finding, Result

log = logging.getLogger(__name__)
TIMEOUT = 5


def _get(url: str, headers: dict | None = None) -> tuple[int, dict | None]:
    req = urllib.request.Request(url, headers={"User-Agent": "Kinga-Scanner/1.0", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return r.status, json.loads(r.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:  # network down, DNS, timeout, bad JSON
        log.info("intel GET failed %s: %s", url, e)
        return 0, None


def _post(url: str, body: dict) -> tuple[int, dict | None]:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": "Kinga-Scanner/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return r.status, json.loads(r.read().decode("utf-8", "replace") or "{}")
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception as e:
        log.info("intel POST failed %s: %s", url, e)
        return 0, None


def domain_age(domain: str) -> tuple[list[Finding], list[tuple[str, str]]]:
    status, data = _get(f"https://rdap.org/domain/{domain}")
    if status == 404:
        return [F(10, "Domain not found in the public registry",
                  f"{domain} has no registration record — it may be new, expired or fake.", "lookalike")], [("Domain age", "not found")]
    if not data:
        return [], []
    for ev in data.get("events", []):
        if ev.get("eventAction") == "registration" and ev.get("eventDate"):
            try:
                reg = datetime.fromisoformat(ev["eventDate"].replace("Z", "+00:00"))
            except ValueError:
                return [], []
            days = (datetime.now(timezone.utc) - reg).days
            meta = [("Domain registered", f"{reg.date().isoformat()} ({days} days ago)")]
            if days < 30:
                return [F(35, f"Brand-new domain ({days} days old)", "Most phishing sites are used within weeks of being registered.", "lookalike")], meta
            if days < 180:
                return [F(12, f"Young domain ({days} days old)", "Less than six months old — be cautious with logins and payments.", "lookalike")], meta
            return [], meta
    return [], []


def safe_browsing(urls: list[str], key: str) -> list[Finding]:
    if not key or not urls:
        return []
    body = {
        "client": {"clientId": "kinga", "clientVersion": "1.0"},
        "threatInfo": {
            "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
            "platformTypes": ["ANY_PLATFORM"], "threatEntryTypes": ["URL"],
            "threatEntries": [{"url": u if "://" in u else "http://" + u} for u in urls[:10]],
        },
    }
    status, data = _post(f"https://safebrowsing.googleapis.com/v4/threatMatches:find?key={key}", body)
    if status == 200 and data and data.get("matches"):
        kinds = sorted({m.get("threatType", "").replace("_", " ").lower() for m in data["matches"]})
        return [F(80, "Listed by Google Safe Browsing", "Flagged as: " + ", ".join(kinds) + ".", "intel")]
    return []


def _vt_stats(data: dict | None) -> dict:
    return ((data or {}).get("data", {}).get("attributes", {}) or {}).get("last_analysis_stats", {}) or {}


def virustotal_url(url: str, key: str) -> tuple[list[Finding], list[tuple[str, str]]]:
    if not key:
        return [], []
    uid = base64.urlsafe_b64encode(url.encode()).decode().rstrip("=")
    status, data = _get(f"https://www.virustotal.com/api/v3/urls/{uid}", {"x-apikey": key})
    if status != 200:
        return [], ([("VirusTotal", "not seen before")] if status == 404 else [])
    s = _vt_stats(data)
    mal, sus = int(s.get("malicious", 0)), int(s.get("suspicious", 0))
    meta = [("VirusTotal", f"{mal} malicious, {sus} suspicious of {sum(int(v) for v in s.values())} engines")]
    if mal or sus:
        return [F(min(95, 30 + 12 * mal + 5 * sus), f"Flagged by {mal + sus} security vendors on VirusTotal",
                  "Independent antivirus and URL scanners consider this link dangerous.", "intel")], meta
    return [], meta


def virustotal_file(sha256: str, key: str) -> tuple[list[Finding], list[tuple[str, str]]]:
    if not key or not sha256:
        return [], []
    status, data = _get(f"https://www.virustotal.com/api/v3/files/{sha256}", {"x-apikey": key})
    if status == 404:
        return [], [("VirusTotal", "file never seen before")]
    if status != 200:
        return [], []
    s = _vt_stats(data)
    mal, sus = int(s.get("malicious", 0)), int(s.get("suspicious", 0))
    meta = [("VirusTotal", f"{mal} malicious, {sus} suspicious of {sum(int(v) for v in s.values())} engines")]
    if mal or sus:
        return [F(min(120, 40 + 12 * mal + 5 * sus), f"Detected by {mal + sus} antivirus engines on VirusTotal",
                  "This exact file is known malware.", "intel")], meta
    return [], meta


def enrich(res: Result, *, safe_browsing_key: str = "", virustotal_key: str = "", rdap: bool = True) -> Result:
    """Add live intel findings/meta to an engine result (in place)."""
    for d in res.domains[:3]:
        if rdap and d:
            f, m = domain_age(d)
            res.findings += f
            res.meta += m
    res.findings += safe_browsing(res.urls, safe_browsing_key)
    for u in res.urls[:3]:
        f, m = virustotal_url(u, virustotal_key)
        res.findings += f
        res.meta += m
    if res.sha256:
        f, m = virustotal_file(res.sha256, virustotal_key)
        res.findings += f
        res.meta += m
    return res
