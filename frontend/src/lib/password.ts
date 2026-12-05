/* Password strength — runs only in the browser; the password is never sent anywhere. */
import type { Finding, ResultData } from "../types";
import { human, secretVerdict } from "./format";
import { LOCAL_TIPS } from "./content";

const COMMON = ["password", "123456", "12345678", "123456789", "1234567890", "qwerty", "abc123", "admin", "letmein", "welcome", "iloveyou",
  "monkey", "dragon", "football", "princess", "sunshine", "password1", "111111", "000000", "tanzania", "simba", "yanga", "mungu",
  "jesus", "love", "baby", "asante", "karibu"];

const F = (weight: number, title: string, detail: string): Finding => ({ weight, title, detail, tip: "pw", category: "Password" });

export function analyzePassword(pw: string): ResultData {
  const f: Finding[] = [];
  const L = pw.length;
  const low = pw.toLowerCase();
  let cs = 0;
  if (/[a-z]/.test(pw)) cs += 26;
  if (/[A-Z]/.test(pw)) cs += 26;
  if (/\d/.test(pw)) cs += 10;
  if (/[^A-Za-z0-9]/.test(pw)) cs += 33;
  let bits = L * Math.log2(cs || 1);
  if (COMMON.includes(low)) {
    bits = Math.min(bits, 6);
    f.push(F(60, "One of the most common passwords", "Attackers try lists of these first — it would fall instantly."));
  } else {
    const hit = COMMON.find((c) => c.length >= 4 && low.includes(c));
    if (hit) {
      bits -= 14;
      f.push(F(25, `Contains a common word ("${hit}")`, "Dictionary words and names are guessed long before random characters."));
    }
  }
  if (L < 8) f.push(F(40, `Too short (${L} characters)`, "Aim for at least 12 — or a four-word passphrase."));
  else if (L < 12) f.push(F(15, "Shorter than 12 characters", "Length is the biggest single factor in strength."));
  if (/(.)\1{2,}/.test(pw)) {
    bits -= 8;
    f.push(F(12, "Repeated characters", '"aaa" or "111" adds almost no strength.'));
  }
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|qwer|wert|asdf|zxcv)/i.test(pw)) {
    bits -= 10;
    f.push(F(18, "Keyboard or number sequence", "Sequences are in every cracking list."));
  }
  if (/(19|20)\d{2}/.test(pw)) {
    bits -= 6;
    f.push(F(10, "Contains a year", "Birth years and anniversaries are guessed early."));
  }
  if (/^[A-Z]?[a-z]+\d{1,4}[!@#$.]?$/.test(pw)) {
    bits -= 10;
    f.push(F(18, "Predictable pattern (Word + numbers)", 'Like "Simba2024!" — the first shape cracking tools try.'));
  }
  if (cs <= 26 && L) f.push(F(12, "Only one type of character", "Mix in words, numbers or symbols — or simply make it longer."));
  bits = Math.max(0, bits);
  const secs = Math.pow(2, bits) / 2 / 1e10;
  const risk = L ? Math.max(2, Math.min(99, Math.round(95 - 7.5 * Math.log10(Math.max(secs, 1))))) : 0;
  const [verdict, summary] = secretVerdict(risk);
  return {
    kind: "password", risk, verdict, summary, findings: f.sort((a, b) => b.weight - a.weight),
    meta: [
      { label: "Length", value: `${L} characters` },
      { label: "Estimated strength", value: `${Math.round(bits)} bits` },
      { label: "Time to crack offline", value: `${human(secs)} (at 10 billion guesses a second)` },
    ],
    categories: [], tips: LOCAL_TIPS.password, highlights: [], evidence: "",
  };
}
