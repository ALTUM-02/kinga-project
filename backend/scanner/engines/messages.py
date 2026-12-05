"""Email, SMS/WhatsApp and QR-content analysis."""
from __future__ import annotations

import re

from .common import F, Finding, Result, kw
from .files import file_name_findings
from .urls import URL_RE, brands_in, official, reg_domain, url_findings


# ---------------------------------------------------------------- email
EMAIL_GROUPS = [
    (12, "Urgency pressure", "urgency", ["urgent", "immediately", "within 24 hours", "act now", "final (notice|warning)",
                                         "expires? today", "as soon as possible", "right away"]),
    (32, "Asks for passwords, PIN or codes", "creds", [r"verify your (account|identity)", r"confirm your (password|account|details|pin)",
                                                       r"log ?in to (restore|verify|unlock)", r"\bpassword\b", r"one[- ]time (pin|code|password)",
                                                       r"\botp\b", r"\bpin\b", r"update (your )?(payment|billing)", "security code"]),
    (25, "Money, gift-card or crypto request", "verify", [r"gift ?cards?", "wire transfer", "bank transfer", "bitcoin", "crypto", "usdt",
                                                          "western union", r"invoice (is )?(attached|overdue)", r"payment (pending|failed)",
                                                          "change of bank details", "new bank account"]),
    (15, "Threatens account closure", "urgency", [r"suspen(d|sion|ded)", "locked", "deactivat", "legal action", r"unauthori[sz]ed",
                                                  r"unusual (sign-?in|activity)", r"will be (closed|terminated)"]),
    (22, "Prize, lottery or inheritance bait", "prize", ["you have won", r"\bwinner\b", "lottery", r"claim your (prize|reward)",
                                                         "inheritance", "beneficiary", "compensation fund"]),
    (8, "Generic greeting", "verify", [r"dear (customer|user|client|sir|madam|member|valued)", "dear account holder"]),
]


def _dom(s: str | None) -> str | None:
    m = re.search(r"@([a-z0-9.-]+)", s or "", re.I)
    return m.group(1).lower() if m else None


def analyze_email(raw: str) -> Result:
    f: list[Finding] = []
    meta: list[tuple[str, str]] = []
    hl: list[str] = []
    head, body = "", raw
    sp = re.search(r"\r?\n\s*\r?\n", raw)
    if re.match(r"^[\w-]+:\s", raw.lstrip()) and sp:
        head = re.sub(r"\r?\n[ \t]+", " ", raw[: sp.start()])
        body = raw[sp.start():]
    H: dict[str, str] = {}
    for line in head.splitlines():
        m = re.match(r"^([\w-]+):\s*(.*)$", line)
        if m:
            k = m.group(1).lower()
            H[k] = (H[k] + " " if k in H else "") + m.group(2)

    frm = H.get("from", "")
    fd, rt, rp = _dom(frm), _dom(H.get("reply-to")), _dom(H.get("return-path"))
    if frm:
        meta.append(("From", frm))
        disp = frm.split("<")[0].strip().replace('"', "")
        for b in brands_in(disp):
            if fd and not official(b, fd):
                f.append(F(35, f"Sender name claims to be {b}", f'Display name says "{disp}" but the address is @{fd}.', "verify"))
        if fd:
            for x in url_findings(fd)[0]:
                if re.search(r"look-alike|pretends|ending|decoy", x.title, re.I):
                    x.title = "Sender domain: " + x.title
                    f.append(x)
    if H.get("subject"):
        meta.append(("Subject", H["subject"]))
    if rt and fd and reg_domain(rt) != reg_domain(fd):
        f.append(F(25, "Replies go somewhere else", f"Reply-To is @{rt}, not the sender's @{fd}.", "replyto"))
    if rp and fd and reg_domain(rp) != reg_domain(fd):
        f.append(F(8, "Bounce address differs", f"Return-Path is @{rp}.", "auth"))
    ar = H.get("authentication-results", "") + (" spf=" + H["received-spf"] if H.get("received-spf") else "")
    for proto in ("spf", "dkim", "dmarc"):
        m = re.search(proto + r"=\s*(\w+)", ar, re.I)
        if not m:
            continue
        v = m.group(1).lower()
        if v in ("fail", "permerror"):
            f.append(F(30, f"{proto.upper()} failed", "The receiving server could not confirm this mail came from the domain it claims.", "auth"))
        elif v in ("softfail", "none", "neutral", "temperror"):
            f.append(F(12, f"{proto.upper()} {v}", "Sender authentication is weak or missing.", "auth"))

    text = re.sub(r"<style[\s\S]*?</style>", "", body, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text).replace("&nbsp;", " ")
    text = re.sub(r"[ \t]+", " ", text)
    alltext = H.get("subject", "") + " " + text
    for w, title, tip, pats in EMAIL_GROUPS:
        m = kw(alltext, pats)
        if m:
            hl += m
            f.append(F(w, title, 'Found: "' + '", "'.join(m[:3]) + '".', tip))

    mismatches = 0
    for href, inner in re.findall(r"<a\b[^>]*href=[\"']([^\"']+)[\"'][^>]*>([\s\S]*?)</a>", body, re.I):
        t = re.sub(r"<[^>]+>", "", inner).strip()
        td = re.search(r"([a-z0-9-]+\.)+[a-z]{2,}", t, re.I)
        hd = re.match(r"^[a-z]+://([^/:?#]+)", href, re.I)
        if td and hd and mismatches < 2:
            if reg_domain(re.sub(r"^www\.", "", td.group(0).lower())) != reg_domain(hd.group(1).lower()):
                mismatches += 1
                hl.append(t)
                f.append(F(40, "Link text lies about its destination", f'Shows "{t[:60]}" but really goes to {hd.group(1)}.', "links"))

    names: list[str] = []
    for n in re.findall(r"(?:filename|name)\*?=\s*\"?([^\"\r\n;]+)", raw, re.I):
        names.append(n.strip())
    for n in re.findall(r"\b[\w\-]+(?:\.(?:pdf|docx?|xlsx?))?\.(?:exe|scr|js|vbs|hta|iso|img|lnk|docm|xlsm|zip|rar|7z|html?)\b", raw, re.I):
        names.append(n.strip())
    names = list(dict.fromkeys(names))
    for n in names:
        fr = file_name_findings(n)
        if fr:
            hl.append(n)
        for x in fr:
            x.title = f"Attachment {n}: {x.title}"
            f.append(x)

    urls = list(dict.fromkeys(URL_RE.findall(alltext) + re.findall(r"href=[\"'](https?:[^\"']+)", body, re.I)))[:8]
    res_urls, res_domains = [], []
    for u in urls:
        uf, host, rd = url_findings(u)
        if uf:
            hl.append(u)
        if host:
            res_urls.append(u)
            res_domains.append(rd)
        for x in uf:
            x.title = "Link: " + x.title
            f.append(x)
    if urls:
        meta.append(("Links found", str(len(urls))))
    if alltext.count("!") > 5 or len(re.findall(r"\b[A-Z]{5,}\b", alltext)) > 6:
        f.append(F(6, "Shouting tone", "Lots of capitals or exclamation marks.", "urgency"))

    ev = ("Subject: " + H["subject"] + "\n\n" if H.get("subject") else "") + re.sub(r"\n\s*\n+", "\n\n", text).strip()
    if names:
        ev += "\n\nAttachments: " + ", ".join(names)
    res = Result("email", f, meta, hl, ev[:2500])
    res.urls, res.domains = res_urls, list(dict.fromkeys(res_domains + ([reg_domain(fd)] if fd else [])))
    return res


# ---------------------------------------------------------------- sms
SMS_GROUPS = [
    (35, "Asks for your PIN or a code", "creds", [r"\bpin\b", "namba ya siri", "nywila", r"\botp\b", "verification code", "password",
                                                  "msimbo", r"code (yako|uliyotumiwa)", r"share (the )?code", r"nitumie (code|namba ya siri)"]),
    (35, '"Sent by mistake — send it back" refund trick', "nosend", ["nimekosea kutuma", "umekosea", "imeingia kimakosa", "kimakosa",
                                                                      "by mistake", r"wrong (number|transfer)", r"send (it )?back", "nirudishie",
                                                                      "rudisha", "ile pesa", r"tuma (kwenye|kwa) (namba|no)", "tuma pesa"]),
    (25, "Prize or winning bait", "prize", ["umeshinda", "zawadi", "bahati nasibu", "hongera", r"you (have )?won", r"\bwinner\b",
                                            "congratulations", "jackpot"]),
    (18, "Threat to block your line or account", "urgency", ["itafungwa", "imefungwa", "line yako", r"account (is )?(blocked|suspended|locked)",
                                                             "suspended", "deactivat", "kusitishwa", "kufungiwa"]),
    (12, "Urgency pressure", "urgency", ["haraka", "sasa hivi", r"ndani ya (saa|masaa|dakika)", "leo tu", r"\burgent", "immediately",
                                         r"within \d+ ?(hours|hrs|minutes)"]),
    (18, "Too-good loan offer", "loan", ["mkopo", "bila dhamana", r"loan (approved|offer)", "instant loan"]),
    (14, "Easy money or job offer", "verify", ["ajira", "nafasi za kazi", r"earn (tsh|\$|ksh)?\s?\d", r"kazi ya (mtandaoni|online)",
                                               r"part[- ]time job", r"daily (pay|income)", "lipwa kila siku"]),
    (18, "Asks for a fee first", "prize", [r"ada ya (usajili|kusajili)", "registration fee", "processing fee", r"tuma \d[\d,]* (kwa|ili)", "lipia"]),
]
MM_BRANDS = [r"m-?pesa", r"tigo ?pesa", "mixx", "airtel money", r"halo ?pesa", "crdb", r"\bnmb\b", "vodacom", r"\byas\b", "selcom"]


def analyze_sms(text: str, sender: str = "") -> Result:
    f: list[Finding] = []
    hl: list[str] = []
    meta = [("Sender", sender)] if sender else []
    t = text or ""
    for w, title, tip, pats in SMS_GROUPS:
        m = kw(t, pats)
        if m:
            hl += m
            f.append(F(w, title, 'Found: "' + '", "'.join(m[:3]) + '".', tip))
    brand = kw(t, MM_BRANDS)
    s = re.sub(r"[\s-]", "", sender or "")
    personal = bool(re.fullmatch(r"(\+?255|0)[67]\d{8}", s))
    if personal and brand:
        f.append(F(32, "Company message from a personal number",
                   f"Real {brand[0]} alerts come from a named sender ID, not a phone number like {sender}.", "verify"))
    elif personal and f:
        f.append(F(10, "Sent from an ordinary phone number", "Scam messages usually come from personal SIM cards.", "verify"))
    if brand and any(x.tip == "nosend" for x in f):
        f.append(F(15, "Fake mobile-money confirmation pattern",
                   'Scammers paste fake "you have received" text to make the refund trick believable. Check your real balance.', "nosend"))
    nums = re.findall(r"(?:\+?255|0)[67]\d{2}[\s-]?\d{3}[\s-]?\d{3}", t)
    if nums and f:
        hl.append(nums[0])
        f.append(F(8, "Asks you to contact another number", f"{nums[0]} — use the official helpline instead.", "verify"))
    urls = list(dict.fromkeys(URL_RE.findall(t)))[:5]
    res = Result("sms", f, meta, hl, t)
    if urls:
        hl += urls
        f.append(F(10, "Contains a link", "Banks and mobile networks rarely send links by SMS.", "links"))
    for u in urls:
        uf, host, rd = url_findings(u)
        if host:
            res.urls.append(u)
            res.domains.append(rd)
        for x in uf:
            x.title = "Link: " + x.title
            f.append(x)
    return res


# ---------------------------------------------------------------- qr
def analyze_qr(content: str) -> Result:
    c = content.strip()
    meta = [("QR content", c[:200] + ("…" if len(c) > 200 else ""))]
    if re.match(r"^WIFI:", c, re.I):
        ssid = (re.search(r"S:([^;]*)", c) or [None, "?"])[1]
        enc = (re.search(r"T:([^;]*)", c) or [None, "none"])[1]
        meta.append(("Wi-Fi network", ssid))
        open_net = enc.lower() in ("nopass", "none", "")
        f = [F(22 if open_net else 10, "Joins a Wi-Fi network" + (" with no password" if open_net else ""),
               "Unknown or open networks can watch your traffic. Avoid banking on them.", "https")]
        return Result("qr", f, meta, text=c)
    if re.match(r"^(tel|sms|smsto|mailto):", c, re.I):
        r = analyze_sms(c)
        r.kind = "qr"
        r.meta = meta
        r.findings.insert(0, F(10, "Starts a call, SMS or email",
                                "Check the number or address before sending anything — premium-rate and scam numbers hide in QR codes.", "verify"))
        return r
    if re.match(r"^(https?://|www\.)", c, re.I) or (re.match(r"^[\w.-]+\.[a-z]{2,}(/|$)", c, re.I) and not re.search(r"\s", c)):
        uf, host, rd = url_findings(c)
        uf.append(F(8, "Link hidden inside a QR code", "You can't see where a QR code leads until it's decoded — exactly why scammers use them.", "qr"))
        if host:
            meta.append(("Opens website", host))
        res = Result("qr", uf, meta, text=c)
        if host:
            res.urls, res.domains = [c], [rd]
        return res
    r = analyze_sms(c)
    r.kind, r.meta = "qr", meta
    return r
