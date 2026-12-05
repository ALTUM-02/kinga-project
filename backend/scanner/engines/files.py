"""File / virus heuristics: disguised programs, macros, droppers, ransomware."""
from __future__ import annotations

import hashlib
import math
import re

from .common import F, Finding, Result

EXEC = {"exe", "scr", "com", "pif", "bat", "cmd", "vbs", "vbe", "js", "jse", "wsf", "wsh", "hta", "ps1", "msi", "jar", "lnk",
        "reg", "cpl", "dll", "apk", "xapk", "iso", "img", "vhd", "msix", "appx", "sh", "dmg"}
MACRO = {"docm", "xlsm", "pptm", "dotm", "xlam"}
ARCH = {"zip", "rar", "7z", "gz", "tar", "cab", "ace"}
DOCLIKE = {"pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "txt", "mp4", "mp3"}
MAGIC = [
    (b"MZ", "pe", "Windows program (EXE/DLL)"), (b"\x7fELF", "elf", "Linux program (ELF)"),
    (b"PK\x03\x04", "zip", "ZIP container (zip / Office / APK / JAR)"), (b"%PDF", "pdf", "PDF document"),
    (b"\xd0\xcf\x11\xe0", "ole", "Legacy Office document"), (b"Rar!", "rar", "RAR archive"),
    (b"7z\xbc\xaf", "7z", "7-Zip archive"), (b"\x89PNG", "png", "PNG image"), (b"\xff\xd8\xff", "jpg", "JPEG image"),
    (b"GIF8", "gif", "GIF image"), (b"\x1f\x8b", "gz", "GZIP archive"), (b"L\x00\x00\x00", "lnk", "Windows shortcut (LNK)"),
    (b"\xca\xfe\xba\xbe", "mach", "Java class / Mach-O program"), (b"#!", "sh", "Script (#!)"),
    (b"\xcf\xfa\xed\xfe", "mach", "macOS program"),
]
CONTENT_RULES = [
    (r"powershell[^\n]{0,80}(-e(nc|ncodedcommand)?\s|-w(indowstyle)?\s+hidden|\biex\b|invoke-expression|downloadstring)", re.I, 40,
     "Hidden or encoded PowerShell", "Running PowerShell hidden or with encoded commands is a hallmark of malware droppers.", "sandbox"),
    (r"WScript\.Shell|Shell\.Application|ActiveXObject", re.I, 25, "Windows scripting objects", "Lets the file run other programs on your computer.", "attach"),
    (r"URLDownloadToFile|DownloadFile\(|Invoke-WebRequest|certutil[^\n]{0,30}-urlcache|bitsadmin\s+/transfer", re.I, 30,
     "Downloads more files from the internet", 'Typical of a "dropper" that fetches the real malware.', "scan"),
    (r"VirtualAlloc(Ex)?|WriteProcessMemory|CreateRemoteThread|NtUnmapViewOfSection", 0, 28, "Process-injection functions",
     "Used to hide malicious code inside legitimate programs.", "scan"),
    (r"AutoOpen|Document_Open|Workbook_Open|Auto_Open", re.I, 25, "Macro that runs automatically", "Code is set to run as soon as the document opens.", "macros"),
    (r"vssadmin[^\n]{0,20}delete|wbadmin[^\n]{0,20}delete|recoveryenabled\s+no", re.I, 50, "Deletes system backups",
     "Ransomware behaviour — it removes restore points before encrypting.", "backup"),
    (r"your (files|documents) (have been|are) encrypted|decrypt(ion)? (key|tool)|pay[^\n]{0,30}\b(btc|bitcoin)\b", re.I, 45,
     "Ransom note text", "Mentions encrypted files and payment for decryption.", "backup"),
    (r"GetAsyncKeyState|SetWindowsHookEx", 0, 20, "Keystroke capture functions", "Can be used to log what you type.", "scan"),
    (r"CurrentVersion\\Run|schtasks[^\n]{0,20}/create", re.I, 22, "Sets itself to start automatically",
     "Adds itself to startup or scheduled tasks to persist.", "scan"),
    (r"eval\s*\(\s*(atob|unescape|String\.fromCharCode)|fromCharCode\([^)]{80,}", re.I, 22, "Obfuscated script code",
     "Code is deliberately scrambled to hide what it does.", "sandbox"),
    (r"cmd(\.exe)?\s+/[ck]\s", re.I, 15, "Runs command-prompt commands", "Executes system commands.", "sandbox"),
]


def file_name_findings(name: str) -> list[Finding]:
    f: list[Finding] = []
    low = name.lower()
    parts = low.split(".")
    ext = parts[-1] if len(parts) > 1 else ""
    if "‮" in name:
        f.append(F(50, "Hidden right-to-left trick in the name", 'A special character reverses the name so "exe" looks like another type.', "ext"))
    if len(parts) >= 3 and parts[-2] in DOCLIKE and ext in EXEC:
        f.append(F(48, f"Double extension (.{parts[-2]}.{ext})", f"It looks like a .{parts[-2]} but is really a .{ext} that runs code.", "ext"))
    elif ext in EXEC:
        f.append(F(32, f"Runs as a program (.{ext})", "Opening this type executes code on your device.", "attach"))
    if ext in MACRO:
        f.append(F(25, f"Macro-enabled Office file (.{ext})", 'Can carry macros that install malware when you click "Enable content".', "macros"))
    if ext in ARCH:
        f.append(F(10, f"Archive (.{ext})", "Archives are used to sneak programs past email filters.", "attach"))
    if ext in ("html", "htm", "svg"):
        f.append(F(18, "Web page as attachment", "HTML attachments often host fake login forms offline.", "attach"))
    return f


def fmt_size(n: int) -> str:
    if n < 1024:
        return f"{n} B"
    if n < 1048576:
        return f"{n / 1024:.1f} KB"
    return f"{n / 1048576:.1f} MB"


def entropy(data: bytes) -> float:
    if not data:
        return 0.0
    counts = [0] * 256
    for b in data:
        counts[b] += 1
    n = len(data)
    return -sum(c / n * math.log2(c / n) for c in counts if c)


def analyze_file(name: str, data: bytes) -> Result:
    f = file_name_findings(name)
    meta: list[tuple[str, str]] = [("File", name), ("Size", fmt_size(len(data)))]
    m = re.search(r"\.([a-z0-9]+)$", name.lower())
    ext = m.group(1) if m else ""
    mg = next((x for x in MAGIC if data.startswith(x[0])), None)
    meta.append(("Detected type", mg[2] if mg else "Text or unknown"))
    kind = mg[1] if mg else ""
    safe_ext = {"pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "jpg", "jpeg", "png", "gif", "txt", "mp3", "mp4", "csv"}
    if kind in ("pe", "elf", "mach", "lnk"):
        if ext in safe_ext:
            f.append(F(55, f"Program disguised as .{ext}", f"The file content is a {mg[2]}, not what its name says.", "ext"))
        elif not any(re.search("program|double", x.title, re.I) for x in f):
            f.append(F(30, "Executable program", f"{mg[2]} — runs code with your permissions.", "scan"))
    if kind == "zip" and ext in ("jpg", "png", "pdf", "txt"):
        f.append(F(30, f"Archive disguised as .{ext}", "The file is really a ZIP container.", "ext"))
    if kind == "ole":
        f.append(F(10, "Legacy Office format", "Old .doc/.xls files are the most common carrier for macro malware.", "macros"))

    sample = data[: 8 * 1024 * 1024]
    txt = sample.decode("latin-1")
    t2 = txt + "\n" + txt.replace("\x00", "") if "\x00" in txt else txt
    if "EICAR-STANDARD-ANTIVIRUS-TEST-FILE" in t2:
        f.append(F(200, "EICAR antivirus test signature",
                   "The harmless industry-standard test file. Real antivirus will flag it — that means your protection works.", "scan"))
    if kind == "zip":
        if "vbaProject.bin" in txt:
            f.append(F(38, "Contains Office macros", "A vbaProject.bin inside the document holds macro code.", "macros"))
        if "classes.dex" in txt and "AndroidManifest.xml" in txt:
            f.append(F(25, "Android app package (APK)", "Installing APKs outside Google Play skips its malware checks.", "store"))
    for pat, flags, w, title, detail, tip in CONTENT_RULES:
        if re.search(pat, t2, flags):
            f.append(F(w, title, detail, tip))
    if kind == "pdf":
        if re.search(r"/JavaScript|/JS\s*[(</]", txt):
            f.append(F(28, "PDF contains JavaScript", "Scripts in PDFs are rarely legitimate and are used in exploits.", "sandbox"))
        if "/Launch" in txt:
            f.append(F(40, "PDF can launch programs", "The /Launch action can start other files.", "sandbox"))
        if re.search(r"/OpenAction|/AA\b", txt):
            f.append(F(10, "PDF runs an action when opened", "Combined with scripts this is a common exploit pattern.", "sandbox"))
        if "/EmbeddedFile" in txt:
            f.append(F(15, "PDF hides an embedded file", "Attackers tuck programs inside PDFs.", "sandbox"))
    H = entropy(data[: 1 << 20])
    meta.append(("Entropy", f"{H:.2f} / 8 bits"))
    if H > 7.2 and kind not in ("zip", "png", "jpg", "gif", "gz", "rar", "7z", "pdf") and ext not in ("mp3", "mp4", "zip", "jpg", "png", "webp", "mkv"):
        f.append(F(20, "Packed or encrypted content", "Very random data in an unexpected place often means a packed or encrypted payload.", "scan"))
    sha = hashlib.sha256(data).hexdigest()
    meta.append(("SHA-256", sha))
    res = Result("file", f, meta)
    res.sha256 = sha
    return res
