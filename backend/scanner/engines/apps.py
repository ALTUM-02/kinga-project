"""Fake / malicious mobile app analysis from what the user describes."""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from .common import F, Finding, Result, kw
from .urls import brands_in

PERMS = [
    ("sms", "Read / send SMS", 25, "smsperm"), ("acc", "Accessibility service", 30, "access"),
    ("ovl", "Display over other apps", 20, "access"), ("adm", "Device administrator", 30, "access"),
    ("ntf", "Notification access", 15, "smsperm"), ("unk", "Install unknown apps", 20, "unknown"),
    ("cal", "Call logs / make calls", 15, "audit"), ("con", "Contacts", 8, "audit"), ("mic", "Microphone", 6, "audit"),
    ("cam", "Camera", 4, "audit"), ("loc", "Precise location", 6, "audit"), ("sto", "All files / storage", 6, "audit"),
]
EXPECT = {
    "messaging": {"sms", "ntf", "con", "cam", "mic", "sto"}, "social": {"con", "cam", "mic", "loc", "sto", "ntf"},
    "banking": {"sms", "cam", "loc"}, "loan": {"cam", "loc"}, "game": set(), "utility": {"sto"}, "vpn": {"ntf"},
    "other": {"cam", "loc", "sto"},
}
OFFICIAL_PKG = {
    "whatsapp": r"^com\.whatsapp(\.w4b)?$", "facebook": r"^com\.facebook\.", "instagram": r"^com\.instagram\.",
    "tiktok": r"^com\.(zhiliaoapp|ss\.android)\.", "google": r"^com\.google\.", "microsoft": r"^com\.microsoft\.",
    "netflix": r"^com\.netflix\.", "binance": r"^com\.binance\.",
}
SOURCES = {
    "official": (10, "Downloaded from a website", "Make sure it was the company's exact official domain."),
    "third": (35, "Downloaded from a third-party APK site", "These sites redistribute apps with no security checks; many are repackaged with malware."),
    "msg": (45, "Install link was sent in a message", "Sending APK links over WhatsApp or SMS is the main way banking trojans spread."),
    "unknown": (20, "Unknown install source", "If you can't say where it came from, treat it as untrusted."),
}


@dataclass
class AppInfo:
    name: str = ""
    package: str = ""
    developer: str = ""
    category: str = "other"
    source: str = "play"
    downloads: int | None = None
    rating: float | None = None
    permissions: list[str] = field(default_factory=list)


def analyze_app(d: AppInfo) -> Result:
    f: list[Finding] = []
    meta = [(k, v) for k, v in (("App", d.name), ("Package", d.package), ("Developer", d.developer)) if v]
    brands = brands_in(d.name)
    if d.source in SOURCES:
        w, t, det = SOURCES[d.source]
        f.append(F(w, t, det, "store"))
    mod = kw(d.name, [r"\bmod(ded)?\b", r"crack(ed)?", r"\bhack\b", r"premium (free|unlocked)", "pro unlocked", r"\bgold\b",
                      r"\bgb\b", r"\bplus\b", r"\bunlimited\b", r"\bdelta\b"])
    if mod and brands:
        f.append(F(38, f'Unofficial "upgraded" copy of {brands[0]}',
                   f'"{d.name}" — modified versions like these are a classic malware carrier and can get your account banned.', "store"))
    elif kw(d.name, [r"\bmod(ded)?\b", r"crack(ed)?", r"\bhack\b", r"premium (free|unlocked)"]):
        f.append(F(28, "Cracked or modified app", "Pirated apps are frequently bundled with spyware.", "store"))
    for b in brands:
        if d.package and b in OFFICIAL_PKG and not re.search(OFFICIAL_PKG[b], d.package.strip()):
            f.append(F(35, f"Package name isn't the official {b} app", f'"{d.package}" doesn\'t match the real publisher\'s package.', "store"))
        dev_re = r"vodacom|m-?pesa" if b == "mpesa" else b
        if d.developer and not re.search(dev_re, d.developer, re.I):
            f.append(F(22, f"Publisher isn't {b}", f'Developer is listed as "{d.developer}".', "store"))
        if d.source in ("play", "appstore") and d.downloads is not None and d.downloads < 5000:
            f.append(F(25, "Copycat store listing", f"A real {b} app has millions of installs, not {d.downloads}.", "store"))
    if d.package and re.match(r"^com\.(example|app|test)\b", d.package, re.I):
        f.append(F(10, "Placeholder-style package name", "Hastily built apps often keep template names.", "store"))
    if d.rating is not None and 0 < d.rating < 3:
        f.append(F(10, f"Poor rating ({d.rating})", "Read the low reviews for reports of fraud or hidden charges.", "audit"))
    exp = EXPECT.get(d.category, set())
    extra = 0
    for pid, label, w, tip in PERMS:
        if pid not in d.permissions:
            continue
        expected = pid in exp
        if not expected and w >= 15:
            extra += 1
        ww = round(w / 4) if expected else w
        if ww >= 4:
            who = "typical" if d.category == "other" else d.category
            f.append(F(ww, f"Permission: {label}",
                       "Normal for this kind of app, but still sensitive." if expected else f"Not needed by a {who} app.", tip))
    p = set(d.permissions)
    if "acc" in p and ({"sms", "ntf"} & p) and ({"ovl", "adm"} & p):
        f.append(F(35, "Banking-trojan permission pattern",
                   "Screen control + reading messages + overlays lets an app steal OTPs and drain mobile-money and bank accounts.", "access"))
    if d.category == "loan" and "con" in p:
        f.append(F(25, "Loan app wants your contacts", "Predatory lenders use contact lists to shame borrowers.", "loan"))
    if extra >= 3:
        f.append(F(15, "Far more access than this app needs", f"{extra} high-risk permissions with no clear purpose.", "audit"))
    return Result("app", f, meta)
