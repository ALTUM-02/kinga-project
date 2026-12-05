/* "Try to catch me" attack generators — everything runs locally in the browser. */
import { allPatterns, COMMON_PATTERNS } from "./pattern";

export const DICT: string[] = [...new Set([
  "123456", "password", "123456789", "12345678", "12345", "qwerty", "1234567", "111111", "123123", "000000", "1234567890", "abc123",
  "password1", "iloveyou", "admin", "welcome", "letmein", "monkey", "dragon", "football", "princess", "sunshine", "master", "shadow",
  "superman", "batman", "trustno1", "starwars", "whatever", "freedom", "hello", "secret", "love", "baby", "angel", "jesus", "god", "money",
  "computer", "internet", "samsung", "iphone", "google", "facebook", "whatsapp", "chelsea", "arsenal", "liverpool", "manutd", "barcelona",
  "madrid", "messi", "ronaldo", "654321", "666666", "121212", "112233", "7777777", "0987654321", "1q2w3e4r", "qwertyuiop", "1qaz2wsx",
  "asdfgh", "zxcvbnm", "passw0rd", "p@ssw0rd", "Password1", "Password123", "qwerty123", "admin123", "root", "toor", "test", "guest",
  "login", "pass", "default", "changeme",
  "tanzania", "simba", "yanga", "mungu", "yesu", "upendo", "amani", "neema", "baraka", "imani", "furaha", "asante", "karibu", "jambo",
  "habari", "mpenzi", "nakupenda", "mama", "baba", "dodoma", "arusha", "mwanza", "zanzibar", "kilimanjaro", "bongo", "kariakoo", "mbeya",
  "moshi", "tanga", "morogoro", "swahili", "bongoflava", "mwanangu", "rafiki", "zawadi", "rehema", "faraja", "tumaini", "mwalimu", "mpesa",
  "vodacom", "tigo", "airtel",
  "john", "mary", "joseph", "peter", "paul", "grace", "james", "david", "daniel", "michael", "fatuma", "amina", "juma", "hassan", "ali",
  "emmanuel", "elizabeth", "joyce", "esther", "anna", "salma", "mohamed", "abdul", "halima", "john123", "mary123", "joseph1",
])];
const BASE = [...new Set(DICT.filter((w) => /^[a-z]{3,}$/.test(w)))];
const leet = (w: string) => w.replace(/a/g, "@").replace(/o/g, "0").replace(/e/g, "3").replace(/i/g, "1").replace(/s/g, "$");
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

export function* dictGen(): Generator<string> {
  yield* DICT;
}

export function* mutationGen(): Generator<string> {
  const SUF = ["!", "@", "#", ".", "*", "?", "1", "12", "123", "1234", "12345", "!!", "01", "007", "2u", "@123"];
  for (const w of BASE) {
    const forms = [...new Set([w, cap(w), w.toUpperCase(), leet(w), leet(cap(w))])];
    for (const f of forms) {
      if (f !== w) yield f;
      for (const s of SUF) yield f + s;
      for (let n = 0; n < 100; n++) {
        yield f + n;
        yield f + n + "!";
      }
      for (let y = 1960; y <= 2026; y++) {
        yield f + y;
        yield f + y + "!";
        yield f + "@" + y;
      }
    }
  }
}

export function* sequenceGen(): Generator<string> {
  const WALK = ["qwerty", "qwertyuiop", "asdfgh", "asdfghjkl", "zxcvbn", "zxcvbnm", "1qaz2wsx", "qazwsx", "1q2w3e4r", "1q2w3e4r5t", "qwe123",
    "asd123", "zaq12wsx", "!qaz@wsx", "poiuytrewq", "mnbvcxz", "qweasdzxc", "147258369", "159753", "852456", "741852963", "abcdef",
    "abcd1234", "abc12345", "a1b2c3", "aaaaaa"];
  for (const w of WALK) {
    yield w;
    yield w + "!";
    yield cap(w);
  }
  for (const c of "abcdefghijklmnopqrstuvwxyz0123456789") for (let L = 4; L <= 10; L++) yield c.repeat(L);
  const p2 = (n: number) => String(n).padStart(2, "0");
  for (let y = 2026; y >= 1950; y--) {
    const Y = String(y), y2 = Y.slice(2);
    yield Y;
    for (let m = 1; m <= 12; m++)
      for (let d = 1; d <= 31; d++) {
        const D = p2(d), M = p2(m);
        yield D + M + Y;
        yield D + M + y2;
        yield Y + M + D;
        yield `${D}/${M}/${Y}`;
      }
  }
}

let PRINT = "";
for (let c = 32; c < 127; c++) PRINT += String.fromCharCode(c);
const MASKS: [string, number][] = [["0123456789", 10], ["abcdefghijklmnopqrstuvwxyz", 8], ["abcdefghijklmnopqrstuvwxyz0123456789", 8], [PRINT, 12]];

/** Brute force by increasing length; for each length: digits, lowercase, lowercase+digits, every character. */
export function* bruteGen(): Generator<string> {
  for (let L = 1; L <= 12; L++)
    for (const [cs, maxL] of MASKS) {
      if (L > maxL) continue;
      const n = cs.length;
      const ix = new Array<number>(L).fill(0);
      const ch = new Array<string>(L).fill(cs[0]);
      for (;;) {
        yield ch.join("");
        let p = L - 1;
        while (p >= 0) {
          ix[p]++;
          if (ix[p] < n) {
            ch[p] = cs[ix[p]];
            break;
          }
          ix[p] = 0;
          ch[p] = cs[0];
          p--;
        }
        if (p < 0) break;
      }
    }
}

/** Exact position of a password in bruteGen's order, or null if beyond its limits. */
export function bruteIndex(pw: string): number | null {
  const chars = [...pw];
  const L = chars.length;
  let off = 0;
  for (let l = 1; l <= 12; l++)
    for (const [cs, maxL] of MASKS) {
      if (l > maxL) continue;
      const n = cs.length;
      if (l === L && chars.every((c) => cs.includes(c))) {
        let r = 0;
        for (const c of chars) r = r * n + cs.indexOf(c);
        return off + r + 1;
      }
      off += n ** l;
    }
  return null;
}

let PRE: number[] | null = null;
/** Sizes of the dictionary, variation and sequence stages. */
export function stageSizes(): number[] {
  if (PRE) return PRE;
  PRE = [dictGen, mutationGen, sequenceGen].map((g) => {
    let n = 0;
    for (const _ of g()) n++;
    return n;
  });
  return PRE;
}

export function* commonPatternGen(): Generator<string> {
  yield* COMMON_PATTERNS;
}
export function* allPatternGen(): Generator<string> {
  const c = new Set(COMMON_PATTERNS);
  for (const p of allPatterns()) if (!c.has(p)) yield p;
}

export type Stage = { name: string; gen: () => Generator<string>; perFrame: number };

export function stagesFor(mode: "password" | "pattern", level: number): Stage[] {
  if (mode === "pattern")
    return [
      { name: "Common shapes", gen: commonPatternGen, perFrame: 1 },
      { name: "Every possible pattern", gen: allPatternGen, perFrame: 450 },
    ];
  return [
    { name: "Common passwords", gen: dictGen, perFrame: 2 },
    { name: "Variations", gen: mutationGen, perFrame: 1800 },
    { name: "Dates & keyboard walks", gen: sequenceGen, perFrame: 3000 },
    { name: "Brute force", gen: bruteGen, perFrame: Infinity },
  ].slice(0, level);
}
