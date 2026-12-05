/* Android unlock-pattern analysis — runs only in the browser. */
import type { Finding, ResultData } from "../types";
import { human, secretVerdict } from "./format";
import { LOCAL_TIPS } from "./content";

export const POS = (i: number): [number, number] => [50 + ((i - 1) % 3) * 100, 50 + Math.floor((i - 1) / 3) * 100];

export const MID: Record<string, number> = {};
([[1, 3, 2], [4, 6, 5], [7, 9, 8], [1, 7, 4], [2, 8, 5], [3, 9, 6], [1, 9, 5], [3, 7, 5]] as const).forEach(([a, b, m]) => {
  MID[`${a},${b}`] = m;
  MID[`${b},${a}`] = m;
});

/** Add a dot like Android does: a skipped, unvisited middle dot is added first. */
export function addDot(seq: number[], i: number): number[] {
  if (seq.includes(i)) return seq;
  const last = seq[seq.length - 1];
  const m = last ? MID[`${last},${i}`] : undefined;
  const out = [...seq];
  if (m && !out.includes(m)) out.push(m);
  out.push(i);
  return out;
}

export const parsePattern = (text: string): number[] =>
  [...text.replace(/[^1-9]/g, "")].reduce<number[]>((s, c) => addDot(s, +c), []);

export function validPattern(s: string): boolean {
  const q = s.split("-").map(Number);
  const v = new Set<number>();
  for (let i = 0; i < q.length; i++) {
    const b = q[i];
    if (!(b >= 1 && b <= 9) || v.has(b)) return false;
    if (i) {
      const m = MID[`${q[i - 1]},${b}`];
      if (m && !v.has(m)) return false;
    }
    v.add(b);
  }
  return q.length >= 4;
}

export const COMMON_PATTERNS: string[] = [...new Set([
  "1-2-3-6-9", "1-4-7-8-9", "1-2-3-5-7-8-9", "3-2-1-4-7-8-9", "1-4-7-8-9-6-3", "7-4-1-5-9-6-3", "7-4-1-5-3-6-9", "1-2-3-6-5-4-7-8-9",
  "3-2-1-4-5-6-9-8-7", "1-2-3-6-9-8-7", "1-2-3-6-9-8-7-4", "1-2-3-6-9-8-7-4-5", "1-4-7-8-5-2-3-6-9", "1-5-9-6-3", "1-2-3-4-5-6-7-8-9",
  "1-4-7-5-3-6-9", "2-5-8-9", "1-2-3-5-7", "1-5-9-8-7", "3-5-7-8-9", "7-5-3-2-1", "1-2-5-8-9", "2-5-8-7", "1-2-5-4", "1-2-3-6", "1-4-7-8",
  "4-5-6-9", "7-8-9-6", "1-2-3-5-8", "1-5-9-6", "1-2-4-5", "5-6-9-8", "1-4-5-2", "2-1-4-5-6-3", "7-4-1-2-3-6-9", "9-6-3-2-1-4-7", "2-4-6-8",
  "4-2-6-8", "2-5-8-6-4", "1-2-3-6-9-5-7", "3-2-1-5-9-8-7", "1-4-7-8-9-5", "1-2-3-4-5-6", "4-5-6-7-8-9", "1-4-7-2-5-8-3-6-9", "1-2-5-6-9",
  "3-6-9-8-7", "7-8-9-5-1", "1-5-7-8-9", "9-8-7-4-1-2-3", "1-2-3-5-9", "7-4-1-2-3", "3-6-9-8-7-4-1",
])].filter(validPattern);

let ALL: string[] | null = null;
/** Every valid pattern of 4–9 dots (389,112), in the order an attacker would try them. */
export function allPatterns(): string[] {
  if (ALL) return ALL;
  const out: string[] = [];
  const order = [1, 3, 7, 9, 2, 4, 6, 8, 5];
  const vis = new Array<boolean>(10).fill(false);
  const path: number[] = [];
  const dfs = (L: number) => {
    if (path.length === L) {
      out.push(path.join("-"));
      return;
    }
    const a = path[path.length - 1];
    for (let b = 1; b <= 9; b++) {
      if (vis[b]) continue;
      const m = MID[`${a},${b}`];
      if (m && !vis[m]) continue;
      vis[b] = true;
      path.push(b);
      dfs(L);
      path.pop();
      vis[b] = false;
    }
  };
  for (let L = 4; L <= 9; L++)
    for (const s of order) {
      vis[s] = true;
      path.push(s);
      dfs(L);
      path.pop();
      vis[s] = false;
    }
  ALL = out;
  return out;
}

const PCOUNT: Record<number, number> = { 4: 1624, 5: 7152, 6: 26016, 7: 72912, 8: 140704, 9: 140704 };
export const lockSecs = (n: number) => Math.floor((n - 1) / 5) * 30;

export function patternRank(s: string): number {
  const ci = COMMON_PATTERNS.indexOf(s);
  if (ci >= 0) return ci + 1;
  const common = new Set(COMMON_PATTERNS);
  let n = COMMON_PATTERNS.length;
  for (const p of allPatterns()) {
    if (common.has(p)) continue;
    n++;
    if (p === s) return n;
  }
  return n;
}

type Pt = [number, number];
function segmentsCross(p1: Pt, p2: Pt, p3: Pt, p4: Pt): boolean {
  const d = (a: Pt, b: Pt, c: Pt) => (c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0]);
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

const F = (weight: number, title: string, detail: string): Finding => ({ weight, title, detail, tip: "ptn", category: "Password" });

export function analyzePattern(seq: number[]): ResultData {
  const s = seq.join("-");
  const L = seq.length;
  const f: Finding[] = [];
  const rank = patternRank(s);
  if (COMMON_PATTERNS.includes(s)) f.push(F(60, "One of the most common patterns", "Letter shapes, straight lines and simple corners are the first things anyone tries."));
  if (L === 4) f.push(F(35, "Only 4 dots", "There are just 1,624 possible 4-dot patterns."));
  else if (L <= 6) f.push(F(15, `Only ${L} dots`, "Each extra dot multiplies the number of possible patterns."));
  if (seq[0] === 1) f.push(F(10, "Starts in the top-left corner", "The most popular starting point, so attackers try it first."));
  else if ([3, 7, 9].includes(seq[0])) f.push(F(5, "Starts in a corner", "Corners are tried before middle and edge dots."));
  const P = seq.map(POS);
  let knight = 0, cross = 0, turns = 0;
  for (let i = 1; i < L; i++) {
    const dx = Math.abs(P[i][0] - P[i - 1][0]) / 100, dy = Math.abs(P[i][1] - P[i - 1][1]) / 100;
    if ((dx === 1 && dy === 2) || (dx === 2 && dy === 1)) knight++;
  }
  for (let i = 0; i < L - 1; i++) for (let j = i + 2; j < L - 1; j++) if (segmentsCross(P[i], P[i + 1], P[j], P[j + 1])) cross++;
  for (let i = 2; i < L; i++) {
    const a = [P[i - 1][0] - P[i - 2][0], P[i - 1][1] - P[i - 2][1]], b = [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]];
    if (a[0] * b[1] - a[1] * b[0] !== 0 || a[0] * b[0] + a[1] * b[1] < 0) turns++;
  }
  if (!knight && !cross) f.push(F(12, "No crossing lines or knight moves", "Patterns without them are easier to guess and to remember from one glance."));
  if (turns <= 1) f.push(F(14, "Very simple shape", "A straight line or a single turn is easy to copy over your shoulder."));
  const secs = lockSecs(rank);
  const risk = Math.max(2, Math.min(99, Math.round(95 - 7.5 * Math.log10(Math.max(secs, 1)))));
  const [verdict, summary] = secretVerdict(risk);
  return {
    kind: "pattern", risk, verdict, summary, findings: f.sort((a, b) => b.weight - a.weight),
    meta: [
      { label: "Dots used", value: `${L} of 9` },
      { label: `Possible patterns with ${L} dots`, value: PCOUNT[L].toLocaleString() },
      { label: "Attacker would find it at", value: `guess #${rank.toLocaleString()} of 389,112` },
      { label: "Time to unlock by guessing on your phone", value: `${human(secs)} (30-second lockout after every 5 wrong tries)` },
      { label: "If the phone's pattern data is stolen", value: "instantly — every pattern can be checked in under a second" },
      { label: "Crossings / knight moves", value: `${cross} / ${knight}` },
    ],
    categories: [], tips: LOCAL_TIPS.pattern, highlights: [], evidence: "",
  };
}
