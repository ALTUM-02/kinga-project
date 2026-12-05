/* Pass a value from the Overview quick-scan (or another page) to a tool page. */
let pending: { kind: string; value: string; run: boolean } | null = null;

export function handoff(kind: string, value: string, run = true) {
  pending = { kind, value, run };
}

export function take(kind: string): { value: string; run: boolean } | null {
  if (pending && pending.kind === kind) {
    const p = pending;
    pending = null;
    return { value: p.value, run: p.run };
  }
  return null;
}

export function detectKind(t: string): "email" | "sms" | "link" {
  const s = t.trim();
  if (/^(from|subject|received|return-path|to|date):/im.test(s) && /\n/.test(s)) return "email";
  if (!/\s/.test(s) && (/^(https?:\/\/|www\.)/i.test(s) || /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s))) return "link";
  if (s.length > 500 || /\b(dear|regards|sincerely|unsubscribe)\b/i.test(s)) return "email";
  return "sms";
}
