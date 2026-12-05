"""Shared helpers for every Kinga detection engine.

Engines are plain Python (no Django imports) so they can be unit-tested and
reused anywhere. Each engine returns a list of ``Finding`` objects; this module
turns them into a risk percentage, verdict, category breakdown and advice.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass, field, asdict
from typing import Iterable


@dataclass
class Finding:
    weight: int
    title: str
    detail: str
    tip: str
    category: str = ""

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class Result:
    kind: str
    findings: list[Finding] = field(default_factory=list)
    meta: list[tuple[str, str]] = field(default_factory=list)
    highlights: list[str] = field(default_factory=list)
    text: str = ""
    risk_override: int | None = None
    risk: int = 0
    verdict: str = ""
    summary: str = ""
    categories: list[tuple[str, int]] = field(default_factory=list)
    tips: list[str] = field(default_factory=list)
    # inputs for optional live threat-intelligence lookups
    urls: list[str] = field(default_factory=list)
    domains: list[str] = field(default_factory=list)
    sha256: str = ""


def F(weight: int, title: str, detail: str, tip: str) -> Finding:
    return Finding(weight, title, detail, tip)


TIPS: dict[str, str] = {
    "verify": "Contact the organisation through a number, app or website you already trust — never the one given in the message.",
    "creds": "No bank, mobile-money provider or employer will ever ask for your PIN, password or one-time code. Never share them, with anyone.",
    "nosend": "Never \"send back\" money someone says they sent by mistake. Check your real balance in the official app or menu — genuine reversals are done by the provider, not by you.",
    "links": "Long-press or hover over a link to see the real address before opening it. For banks and email, type the address yourself or use the official app.",
    "https": "Never type passwords or payment details on a page that isn't HTTPS on the exact official domain.",
    "short": "Short links hide where they lead. Ask the sender what it is, or expand it with a link-preview service first.",
    "lookalike": "Read the domain letter by letter — attackers swap 0/o, 1/l, rn/m, or add words like -secure, -login, -verify.",
    "attach": "Don't open attachments you weren't expecting, especially programs, scripts, shortcuts, disk images and archives.",
    "macros": "Keep Office macros disabled and never click \"Enable content\" on a document someone sent you.",
    "auth": "Mail that fails SPF, DKIM or DMARC may be forged. Ask your mail admin to enforce DMARC so it is blocked automatically.",
    "replyto": "Before replying, check which address your reply will actually go to.",
    "urgency": "Urgency and fear are pressure tactics. Pause, then verify independently before you act.",
    "prize": "You can't win a draw you never entered. Real prizes never require a fee, your PIN or a \"processing\" payment.",
    "store": "Install apps only from Google Play or the App Store, and check that the developer name is the real company.",
    "unknown": "Keep \"Install unknown apps\" switched off in Android settings.",
    "access": "Grant Accessibility, \"display over other apps\" and device-admin rights only to apps you fully trust — these let an app read and control your screen.",
    "smsperm": "An app that isn't your messaging app has no reason to read your SMS or notifications — that is how one-time codes get stolen.",
    "audit": "Review permissions regularly in Settings → Apps → Permissions, and remove what an app doesn't need.",
    "protect": "Keep Google Play Protect on and your phone's system updates current.",
    "loan": "Use only lenders licensed by the Bank of Tanzania; loan apps that take your contacts may harass your family and friends.",
    "scan": "Scan the file with up-to-date antivirus before opening, and look up its SHA-256 fingerprint on VirusTotal.",
    "ext": "Turn on \"Show file extensions\" so a program can't pose as a PDF or photo.",
    "sandbox": "Open doubtful documents only in a protected viewer or sandbox, and never from an administrator account.",
    "backup": "Keep offline or cloud backups with version history — they are the best protection against ransomware.",
    "ip": "Real services use their name in the address, not a raw number like 185.23.10.4.",
    "qr": "Before paying or logging in from a QR code, check the decoded address. On posters and meters, look for a sticker placed over the original.",
    "report": "Report it: forward scam SMS to 15040 (TCRA) in Tanzania; send phishing email to your IT team and the company being impersonated, then delete it.",
    "mfa": "Turn on two-step verification for email, banking and social accounts so a stolen password alone isn't enough.",
    "intel": "Independent threat-intelligence services have flagged this. Treat it as malicious even if it looks harmless.",
}

GENERAL: dict[str, list[str]] = {
    "email": ["mfa", "report", "links"],
    "sms": ["report", "creds", "verify"],
    "link": ["links", "mfa"],
    "qr": ["qr", "links"],
    "app": ["protect", "audit", "store"],
    "file": ["scan", "backup", "ext"],
}

CAT: dict[str, str] = {
    "verify": "Identity", "replyto": "Identity", "auth": "Identity",
    "creds": "Manipulation", "nosend": "Manipulation", "urgency": "Manipulation", "prize": "Manipulation", "loan": "Manipulation",
    "links": "Links", "https": "Links", "short": "Links", "lookalike": "Links", "ip": "Links", "qr": "Links",
    "attach": "Payload", "macros": "Payload", "ext": "Payload", "scan": "Payload", "sandbox": "Payload", "backup": "Payload",
    "store": "Source", "unknown": "Permissions", "access": "Permissions", "smsperm": "Permissions", "audit": "Permissions", "protect": "Permissions",
    "intel": "Threat intel",
}

TOOL_CATS: dict[str, list[str]] = {
    "email": ["Identity", "Manipulation", "Links", "Payload"],
    "sms": ["Identity", "Manipulation", "Links"],
    "link": ["Links"],
    "qr": ["Links", "Manipulation"],
    "app": ["Source", "Permissions"],
    "file": ["Payload"],
}


def cat_of(f: Finding) -> str:
    if f.title.startswith("Link:"):
        return "Links"
    if f.title.startswith("Sender"):
        return "Identity"
    if f.title.startswith("Attachment"):
        return "Payload"
    return CAT.get(f.tip, "Other")


def kw(text: str, patterns: Iterable[str]) -> list[str]:
    """Return the matched text for every pattern found (case-insensitive)."""
    out = []
    for p in patterns:
        m = re.search(p, text, re.I)
        if m:
            out.append(m.group(0))
    return out


def score(findings: list[Finding]) -> int:
    if not findings:
        return 3
    if any(f.weight >= 200 for f in findings):
        return 100
    total = sum(f.weight for f in findings)
    p = round(100 * (1 - math.exp(-total / 70)))
    if any(f.weight >= 45 for f in findings):
        p = max(p, 72)
    return min(99, max(p, 8))


def verdict(p: int) -> tuple[str, str]:
    if p < 20:
        return "Looks safe", "No strong warning signs."
    if p < 45:
        return "Low risk", "A few weak signs — stay alert."
    if p < 70:
        return "Suspicious", "Several warning signs. Verify before acting."
    if p < 88:
        return "High risk", "Strong signs of a scam or attack. Don't interact."
    return "Dangerous", "Almost certainly malicious. Delete it and report."


def finalize(res: Result) -> Result:
    """Fill risk, verdict, categories and tips on an engine result."""
    for f in res.findings:
        f.category = cat_of(f)
    res.findings.sort(key=lambda f: -f.weight)
    res.risk = res.risk_override if res.risk_override is not None else score(res.findings)
    res.verdict, res.summary = verdict(res.risk)
    cats = list(dict.fromkeys(TOOL_CATS.get(res.kind, []) + [f.category for f in res.findings]))
    res.categories = []
    for c in cats:
        w = sum(f.weight for f in res.findings if f.category == c)
        res.categories.append((c, min(99, round(100 * (1 - math.exp(-w / 45)))) if w else 0))
    keys = list(dict.fromkeys([f.tip for f in res.findings] + GENERAL.get(res.kind, [])))
    res.tips = [TIPS[k] for k in keys if k in TIPS]
    # de-duplicate findings with identical titles (keep heaviest)
    seen, uniq = set(), []
    for f in res.findings:
        if f.title not in seen:
            seen.add(f.title)
            uniq.append(f)
    res.findings = uniq
    return res
