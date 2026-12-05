export const col = (p: number) => `color-mix(in oklab, var(--pink) ${p}%, var(--safe))`;

const pl = (n: number, u: string) => `${n} ${u}${n === 1 ? "" : "s"}`;
export function human(s: number): string {
  if (s < 1) return "instantly";
  if (s < 60) return pl(Math.round(s), "second");
  if (s < 3600) return pl(Math.round(s / 60), "minute");
  if (s < 86400) return pl(Math.round(s / 3600), "hour");
  if (s < 3.15e7) return pl(Math.round(s / 86400), "day");
  if (s < 3.15e9) return pl(Math.round(s / 3.15e7), "year");
  return "centuries";
}

export function ago(iso: string | number | null | undefined): string {
  if (!iso) return "—";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export const fmtN = (n: number) => (n >= 1e15 ? n.toExponential(2) : Math.round(n).toLocaleString());

export const KIND_LABEL: Record<string, string> = {
  email: "Email", sms: "SMS", link: "Link", qr: "QR code", app: "Fake app", file: "File",
  password: "Password", pattern: "Pattern lock",
};

export function level(w: number): [string, number] {
  if (w >= 35) return ["Severe", 90];
  if (w >= 20) return ["Major", 65];
  if (w >= 10) return ["Moderate", 40];
  return ["Minor", 10];
}

export function secretVerdict(p: number): [string, string] {
  if (p < 20) return ["Very strong", "This would take an attacker an impractically long time."];
  if (p < 45) return ["Strong", "Good — a longer passphrase would make it even better."];
  if (p < 70) return ["Fair", "Could be cracked with determined effort."];
  if (p < 88) return ["Weak", "Would fall quickly in a real attack."];
  return ["Very weak", "Would be cracked almost instantly."];
}

/** Split text into plain/marked segments for the evidence view. */
export function highlightSegments(text: string, terms: string[]): { t: string; m: boolean }[] {
  const low = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const term of new Set(terms.filter((x) => x && x.trim().length > 1))) {
    const q = term.toLowerCase();
    let i = low.indexOf(q);
    while (i > -1) {
      ranges.push([i, i + q.length]);
      i = low.indexOf(q, i + q.length);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  const out: { t: string; m: boolean }[] = [];
  let p = 0;
  for (const [a, b] of merged) {
    if (a > p) out.push({ t: text.slice(p, a), m: false });
    out.push({ t: text.slice(a, b), m: true });
    p = b;
  }
  if (p < text.length) out.push({ t: text.slice(p), m: false });
  return out;
}

export function reportText(r: { kind: string; risk: number; verdict: string; meta: { label: string; value: string }[]; findings: { title: string; detail: string }[]; tips: string[] }): string {
  return [
    `Kinga security report — ${KIND_LABEL[r.kind] ?? r.kind}`,
    `Risk: ${r.risk}% (${r.verdict})`,
    ...r.meta.map((m) => `${m.label}: ${m.value}`),
    "",
    "Warning signs:",
    ...(r.findings.length ? r.findings.map((f) => `- ${f.title} — ${f.detail}`) : ["- None found"]),
    "",
    "How to protect yourself:",
    ...r.tips.map((t, i) => `${i + 1}. ${t}`),
  ].join("\n");
}

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("kinga-toast", { detail: message }));
}

export async function copyText(text: string, ok = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast(ok);
  } catch {
    toast("Copy was blocked by the browser");
  }
}
