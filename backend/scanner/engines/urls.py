"""Link / URL analysis — inspects the address only, never opens it."""
from __future__ import annotations

import re
from urllib.parse import urlsplit

from .common import F, Finding, Result, kw

SLD = {"co", "go", "or", "ac", "ne", "com", "org", "gov", "net", "edu", "sc"}
BRANDS: dict[str, list[str]] = {
    "paypal": ["paypal.com"], "apple": ["apple.com", "icloud.com"],
    "microsoft": ["microsoft.com", "live.com", "office.com", "outlook.com"],
    "google": ["google.com", "gmail.com", "youtube.com"], "amazon": ["amazon.com"],
    "facebook": ["facebook.com", "fb.com"], "instagram": ["instagram.com"],
    "whatsapp": ["whatsapp.com", "whatsapp.net"], "netflix": ["netflix.com"],
    "vodacom": ["vodacom.co.tz", "vodacom.com"], "mpesa": ["vodacom.co.tz", "vodacom.com"],
    "airtel": ["airtel.co.tz", "airtel.com", "airtel.in"], "crdb": ["crdbbank.co.tz"],
    "nmb": ["nmbbank.co.tz"], "tra": ["tra.go.tz"], "dhl": ["dhl.com"],
    "binance": ["binance.com"], "tiktok": ["tiktok.com"],
}
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "cutt.ly", "rb.gy",
              "shorturl.at", "tiny.cc", "s.id", "t.ly", "rebrand.ly", "bit.do", "shorte.st", "v.gd"}
BAD_TLDS = {"zip", "mov", "xyz", "top", "tk", "ml", "ga", "cf", "gq", "icu", "cyou", "rest", "click", "buzz",
            "quest", "sbs", "monster", "cam", "bond", "lol", "work", "support", "kim", "loan", "country", "fit", "cfd"}
URL_RE = re.compile(
    r"\b(?:https?://|www\.)[^\s<>\"'{}|\\^`]+"
    r"|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|xyz|top|ly|co|tz|info|online|site|link|click|me|io|zip|app|live|cc)/[^\s<>\"']*",
    re.I,
)


def reg_domain(host: str) -> str:
    p = [x for x in host.split(".") if x]
    if len(p) >= 3 and len(p[-1]) == 2 and p[-2] in SLD:
        return ".".join(p[-3:])
    return ".".join(p[-2:])


def official(brand: str, host: str) -> bool:
    return any(host == d or host.endswith("." + d) for d in BRANDS[brand])


def lev(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def normalize(t: str) -> str:
    t = t.replace("rn", "m").replace("vv", "w")
    return t.translate(str.maketrans({"0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "$": "s"}))


def brands_in(text: str) -> list[str]:
    toks = re.split(r"[^a-z0-9]+", text.lower().replace("m-pesa", "mpesa"))
    out = []
    for t in toks:
        for b in BRANDS:
            if b not in out and (t == b or (len(b) >= 5 and t.startswith(b) and len(t) <= len(b) + 8)):
                out.append(b)
    return out


def url_findings(raw: str) -> tuple[list[Finding], str, str]:
    f: list[Finding] = []
    s = re.sub(r"[)\].,;>\"']+$", "", raw.strip())
    if re.match(r"^(javascript|data|vbscript):", s, re.I):
        return [F(55, "Script link", 'This "link" runs code instead of opening a page.', "links")], "", ""
    had_scheme = bool(re.match(r"^[a-z][a-z0-9+.-]*://", s, re.I))
    if not had_scheme:
        s = "http://" + s
    try:
        u = urlsplit(s)
        host = (u.hostname or "").lower()
        port = u.port
    except ValueError:
        return [F(10, "Malformed address", "The address could not be read properly — often a sign of deliberate obfuscation.", "links")], "", ""
    if not host:
        return [F(10, "Malformed address", "No website name could be found in this address.", "links")], "", ""
    rd = reg_domain(host)
    tld = host.rsplit(".", 1)[-1]
    is_official = any(official(b, host) for b in BRANDS)

    if had_scheme and u.scheme == "http":
        f.append(F(12, "No encryption (HTTP)", "Anything you type on this page can be read in transit.", "https"))
    if re.fullmatch(r"\d{1,3}(\.\d{1,3}){3}", host) or ":" in host:
        f.append(F(35, "Raw IP address instead of a name", f"{host} — legitimate services almost never send these.", "ip"))
    if "xn--" in host:
        f.append(F(32, "Disguised international characters (punycode)", "The domain uses look-alike letters from other alphabets.", "lookalike"))
    if u.username:
        f.append(F(35, '"@" trick in the address', f"Everything before the @ is ignored by the browser; the real site is {host}.", "links"))
    if host in SHORTENERS:
        f.append(F(20, "Shortened link", f"The real destination is hidden behind {host}.", "short"))
    if tld in BAD_TLDS:
        f.append(F(18, f"High-abuse domain ending (.{tld})", "This ending is cheap and heavily used for phishing and scam sites.", "lookalike"))
    if len(host.split(".")) >= 5:
        f.append(F(12, "Unusually deep subdomains", "Long chains like a.b.c.d.site push the real domain out of view.", "lookalike"))
    if host.count("-") >= 2:
        f.append(F(8, "Many hyphens in the domain", 'Common in throwaway phishing domains ("secure-login-verify").', "lookalike"))

    seen: set[str] = set()
    for t in re.split(r"[.-]", host):
        for b in BRANDS:
            if b in seen or official(b, host):
                continue
            if t == b:
                seen.add(b)
                f.append(F(40, f"Pretends to be {b}", f'"{b}" appears in the address, but the site really belongs to {rd}.', "lookalike"))
            elif len(t) >= 4 and (normalize(t) == b or (len(b) >= 5 and lev(t, b) == 1)):
                seen.add(b)
                f.append(F(45, f"Look-alike of {b}", f'"{t}" is spelled to look like "{b}".', "lookalike"))
    for b, domains in BRANDS.items():
        if b in seen or official(b, host):
            continue
        d = next((d for d in domains if host.startswith(d + ".") or ("." + d + ".") in host), None)
        if d:
            seen.add(b)
            f.append(F(45, f"Real {b} address used as a decoy", f'The address starts with "{d}" but the site really belongs to {rd}.', "lookalike"))

    if port and port not in (80, 443):
        f.append(F(15, f"Unusual port :{port}", "Normal websites don't need a custom port number.", "links"))
    bait = kw((u.path + "?" + u.query).lower(), ["login", "signin", "verify", "update", "secure", "account", "wallet",
                                                 "confirm", "unlock", "reset", "bonus", "claim", "webscr"])
    if bait and not is_official:
        f.append(F(12, "Bait words in the address", "Contains: " + ", ".join(bait[:4]) + ".", "links"))
    m = re.search(r"\.([a-z0-9]{2,5})$", u.path, re.I)
    ext = m.group(1).lower() if m else ""
    if ext == "apk":
        f.append(F(38, "Downloads an Android app (.apk)", "Installing apps from links bypasses Google Play's checks.", "store"))
    elif ext in {"exe", "scr", "msi", "bat", "js", "vbs", "hta", "ps1", "jar", "lnk", "iso"}:
        f.append(F(38, f"Downloads a program (.{ext})", "Opening it would run code on your computer.", "attach"))
    if len(s) > 110:
        f.append(F(6, "Very long address", "Long addresses hide the important part.", "links"))
    if len(re.findall(r"%[0-9a-f]{2}", s, re.I)) > 6:
        f.append(F(8, "Heavily encoded characters", "Encoding hides what the address really contains.", "links"))
    return f, host, rd


def analyze_link(raw: str) -> Result:
    f, host, rd = url_findings(raw)
    meta = [("Host", host), ("Registered domain", rd)] if host else []
    res = Result("link", f, meta)
    if host:
        res.urls = [raw.strip()]
        res.domains = [rd]
    return res
