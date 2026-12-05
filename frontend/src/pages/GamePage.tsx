import { useEffect, useRef, useState } from "react";
import PatternGrid, { MiniPattern } from "../components/PatternGrid";
import { bruteIndex, stageSizes, stagesFor, type Stage } from "../lib/attack";
import { copyText, fmtN, human, toast } from "../lib/format";
import { takeForGame } from "../lib/gameBridge";
import { lockSecs, parsePattern } from "../lib/pattern";

type Mode = "password" | "pattern";
const STORE_CAP = 400_000;
const BRUTE_MS = 20_000;
const GPU = 1e10;
const RING = 14;
const PAGE = 500;

interface Outcome {
  type: "caught" | "free" | "stopped";
  title: string;
  body: string;
  score: number;
  best: boolean;
  tip?: string;
}
interface Engine {
  run: boolean;
  mode: Mode;
  secret: string;
  level: number;
  stages: Stage[];
  si: number;
  it: Generator<string> | null;
  n: number;
  stored: string[];
  ring: string[];
  bounds: [number, number][];
  t0: number;
  bt0: number;
  el: number;
  caught: boolean | null;
  done: boolean;
  outcome: Outcome | null;
}

const blank = (): Engine => ({
  run: false, mode: "password", secret: "", level: 4, stages: [], si: 0, it: null, n: 0, stored: [], ring: new Array(RING).fill(""),
  bounds: [], t0: 0, bt0: 0, el: 0, caught: null, done: false, outcome: null,
});

const bestKey = (m: Mode) => "kinga-best-" + m;
function getBest(m: Mode): number {
  try {
    return Number(localStorage.getItem(bestKey(m))) || 0;
  } catch {
    return 0;
  }
}
function setBest(m: Mode, v: number) {
  try {
    localStorage.setItem(bestKey(m), String(v));
  } catch {
    /* ignore */
  }
}

export default function GamePage() {
  const [mode, setMode] = useState<Mode>("password");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [seq, setSeq] = useState<number[]>([]);
  const [seqText, setSeqText] = useState("");
  const [level, setLevel] = useState(4);
  const [, setTick] = useState(0);
  const [page, setPage] = useState(0);
  const [found, setFound] = useState(-1);
  const [query, setQuery] = useState("");
  const eng = useRef<Engine>(blank());
  const raf = useRef(0);

  useEffect(() => {
    const p = takeForGame();
    if (p?.mode === "password") {
      setMode("password");
      setPw(p.value);
    } else if (p?.mode === "pattern") {
      setMode("pattern");
      const s = parsePattern(p.value);
      setSeq(s);
      setSeqText(s.join("-"));
    }
    return () => {
      eng.current.run = false;
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const rerender = () => setTick((t) => t + 1);

  const finish = (caught: boolean, why: "caught" | "exhausted" | "timeout" | "stopped") => {
    const g = eng.current;
    g.run = false;
    g.done = true;
    g.caught = caught;
    g.el = (performance.now() - g.t0) / 1000;
    g.si = Math.min(g.si, g.stages.length - 1);
    const stage = g.stages[g.si]?.name ?? "";
    let o: Outcome;
    if (why === "stopped") {
      o = { type: "stopped", title: "Stopped", body: `You stopped the attack after ${fmtN(g.n)} guesses.`, score: 0, best: false };
    } else if (caught) {
      const score = Math.round(100 * Math.log10(g.n + 1));
      const real = g.mode === "pattern"
        ? `Someone holding your phone would need about ${human(lockSecs(g.n))} of guessing, even with the lockout.`
        : `A real cracking rig at 10 billion guesses a second would find it ${g.n / GPU < 1 ? "in under a second" : "in " + human(g.n / GPU)}.`;
      o = {
        type: "caught", title: `Caught on guess #${fmtN(g.n)}`, score, best: false,
        body: `The hacker found your ${g.mode} in the ${stage} stage after ${g.el.toFixed(1)} seconds in your browser. ${real}`,
        tip: g.mode === "pattern" ? "Tip: use 7+ dots with crossings, or switch to a PIN or password." : "Tip: a passphrase of four random words escapes every stage.",
      };
    } else {
      let proj: number;
      let line: string;
      if (g.mode === "pattern") {
        proj = 389_112;
        line = "Every possible pattern was tried — this shouldn't happen for a valid pattern.";
      } else {
        const pre = stageSizes();
        const bi = bruteIndex(g.secret);
        if (bi != null) {
          proj = pre[0] + pre[1] + pre[2] + bi;
          line = `A GPU farm running the full attack would reach it on guess #${fmtN(proj)} — about ${human(proj / GPU)} at 10 billion guesses a second.`;
        } else {
          const L = [...g.secret].length;
          proj = Math.pow(95, L);
          line = `It is longer than this attacker's brute-force limit. Trying every ${L}-character combination would take about ${human(proj / 2 / GPU)} even at 10 billion guesses a second.`;
        }
      }
      const score = Math.round(100 * Math.log10(proj + 1)) + 250;
      o = {
        type: "free", title: `Not caught after ${fmtN(g.n)} guesses`, score, best: false,
        body: (g.level < 4 && g.mode === "password" ? "This attacker gave up. " : why === "timeout" ? "The live brute-force round ran out of time. " : "") + line,
      };
    }
    if (o.type !== "stopped" && o.score > getBest(g.mode)) {
      setBest(g.mode, o.score);
      o.best = true;
    }
    g.outcome = o;
    rerender();
  };

  const frame = () => {
    const g = eng.current;
    if (!g.run || !g.it) return;
    const tEnd = performance.now() + 14;
    let k = 0;
    let cap = g.stages[g.si].perFrame;
    for (;;) {
      if (k >= cap) break;
      if ((k & 255) === 0 && performance.now() > tEnd) break;
      const r = g.it.next();
      if (r.done) {
        g.si++;
        if (g.si >= g.stages.length) {
          finish(false, "exhausted");
          return;
        }
        g.bounds.push([g.si, g.n]);
        g.it = g.stages[g.si].gen();
        cap = g.stages[g.si].perFrame;
        if (g.stages[g.si].name === "Brute force") g.bt0 = performance.now();
        break;
      }
      const guess = r.value;
      g.n++;
      k++;
      g.ring[g.n % RING] = guess;
      if (g.stored.length < STORE_CAP) g.stored.push(guess);
      if (guess === g.secret) {
        finish(true, "caught");
        return;
      }
    }
    if (g.bt0 && performance.now() - g.bt0 > BRUTE_MS) {
      finish(false, "timeout");
      return;
    }
    rerender();
    raf.current = requestAnimationFrame(frame);
  };

  const start = () => {
    if (eng.current.run) return;
    let secret = "";
    if (mode === "password") {
      if (!pw) {
        toast("Type a password to hide first");
        return;
      }
      secret = pw;
    } else {
      if (seq.length < 4) {
        toast("Draw a pattern of at least 4 dots");
        return;
      }
      secret = seq.join("-");
    }
    const stages = stagesFor(mode, level);
    eng.current = { ...blank(), run: true, mode, secret, level, stages, it: stages[0].gen(), bounds: [[0, 0]], t0: performance.now() };
    setPage(0);
    setFound(-1);
    rerender();
    raf.current = requestAnimationFrame(frame);
  };

  const stop = () => {
    if (eng.current.run) {
      cancelAnimationFrame(raf.current);
      finish(false, "stopped");
    }
  };

  const g = eng.current;
  const el = g.t0 ? ((g.done ? g.el * 1000 : performance.now() - g.t0) / 1000) : 0;
  const speed = g.n && el > 0.05 ? g.n / el : 0;
  const stages = g.stages.length ? g.stages : stagesFor(mode, level);
  const current = g.n ? g.ring[g.n % RING] : "";
  const log: string[] = [];
  for (let i = Math.max(1, g.n - RING + 1); i <= g.n; i++) log.push(`#${String(i).padStart(9, " ")}  ${g.ring[i % RING]}`);
  const stageClass = (i: number) =>
    !g.stages.length ? "" : i < g.si ? "done" : i === g.si && (g.run || g.caught) ? "on" : g.done && !g.caught && g.outcome?.type !== "stopped" && i <= g.si ? "done" : "";

  // attempts viewer
  const total = g.stored.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const pg = Math.min(page, pages - 1);
  const from = pg * PAGE;
  const items = g.stored.slice(from, from + PAGE);
  const search = () => {
    const i = g.stored.indexOf(query);
    if (!query) return toast("Type a guess to search");
    if (i < 0) return toast(`"${query}" was not among the listed guesses`);
    setFound(i);
    setPage(Math.floor(i / PAGE));
    toast(`Tried on guess #${(i + 1).toLocaleString()}`);
  };

  return (
    <section>
      <div className="vh">
        <h1>Try to catch me</h1>
        <p>Hide a password or unlock pattern, then release the hacker. Watch every guess it fires — common passwords, clever variations, dates, then raw brute force — and see whether it catches you. Your secret never leaves this page.</p>
      </div>
      <div className="game">
        <div className="card">
          <div className="seg" role="group" aria-label="What to hide">
            {(["password", "pattern"] as Mode[]).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} disabled={g.run} onClick={() => setMode(m)}>{m === "password" ? "Password" : "Pattern"}</button>
            ))}
          </div>
          {mode === "password" ? (
            <div>
              <label htmlFor="gp">Your secret password</label>
              <input id="gp" type={show ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Type a password to hide" value={pw}
                onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") start(); }} />
              <label className="check" style={{ marginTop: 10 }}><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show</label>
              <div className="field" style={{ marginTop: 16 }}>
                <label htmlFor="glv">Attacker</label>
                <select id="glv" value={level} onChange={(e) => setLevel(Number(e.target.value))} disabled={g.run}>
                  <option value={1}>Script kiddie — common passwords only</option>
                  <option value={2}>Hacker — + variations like Simba2024!</option>
                  <option value={3}>Pro cracker — + dates &amp; keyboard walks</option>
                  <option value={4}>GPU farm — everything + brute force</option>
                </select>
              </div>
            </div>
          ) : (
            <div>
              <PatternGrid value={seq} onChange={(s) => { setSeq(s); setSeqText(s.join("-")); }} />
              <label htmlFor="pt2">…or type the dots</label>
              <input id="pt2" type="text" inputMode="numeric" autoComplete="off" placeholder="e.g. 2-7-6-1-8" value={seqText}
                onChange={(e) => { setSeqText(e.target.value); setSeq(parsePattern(e.target.value)); }} />
            </div>
          )}
          <div className="actions">
            {g.run ? <button type="button" className="btn ghost" onClick={stop}>Stop</button> : <button type="button" className="btn" onClick={start}>Release the hacker</button>}
          </div>
          <p className="note">Best score on this device — password: <b>{getBest("password") || "—"}</b> · pattern: <b>{getBest("pattern") || "—"}</b></p>
          <p className="note">Ideas to try: <code>simba</code>, <code>Simba2024!</code>, <code>12081995</code>, <code>qwerty123</code>, a 4-word passphrase.</p>
        </div>

        <div className="card">
          <div className="gtop">
            <div>
              <div className="gstate">{g.run ? "Hunting…" : g.outcome ? (g.outcome.type === "caught" ? "Caught you!" : g.outcome.type === "free" ? "You escaped!" : "Stopped") : "Ready when you are"}</div>
              <div className="sub">{g.run ? `The hacker is guessing your ${g.mode}.` : g.outcome ? `Last stage: ${stages[Math.min(g.si, stages.length - 1)]?.name}` : "Choose a secret and release the hacker."}</div>
            </div>
            {current && <div className="gnow">{g.mode === "pattern" && <MiniPattern value={current} />}{current}</div>}
          </div>
          <div className="gstats">
            <div><b>{fmtN(g.n)}</b><span>Guesses tried</span></div>
            <div><b>{el.toFixed(1)} s</b><span>Elapsed</span></div>
            <div><b>{speed ? fmtN(speed) + "/s" : "—"}</b><span>Speed in your browser</span></div>
            <div><b>{g.stages.length ? g.stages[Math.min(g.si, g.stages.length - 1)].name : "—"}</b><span>Current attack</span></div>
          </div>
          <div className="phases">{stages.map((s, i) => <span key={s.name} className={stageClass(i)}>{i + 1}. {s.name}</span>)}</div>
          <pre className="glog" aria-hidden="true">{log.length ? log.join("\n") : "$ waiting for a target…"}</pre>
          {g.outcome && g.outcome.type !== "stopped" && (
            <div className={"gres " + (g.outcome.type === "caught" ? "caught" : "free")} aria-live="polite">
              <h3>{g.outcome.title}</h3>
              <p>{g.outcome.body}</p>
              <div className="big">{g.outcome.score} pts</div>
              {g.outcome.best && <p className="sub">New best score on this device!</p>}
              {g.outcome.tip && <p className="sub" style={{ marginTop: 6 }}>{g.outcome.tip}</p>}
              <div className="actions"><a className="btn ghost" href="#all-guesses">See every guess it tried ↓</a></div>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }} id="all-guesses">
        <h2>Every guess the hacker tried</h2>
        {g.run ? (
          <p className="ok">Collecting guesses… {fmtN(g.n)} so far. The full list appears here when the attack ends.</p>
        ) : !total ? (
          <p className="ok">Run an attack and every attempted password or pattern will be listed here, in the order it was tried.</p>
        ) : (
          <>
            <p className="sub" style={{ marginBottom: 12 }}>
              {fmtN(g.n)} guesses in total
              {g.n > total ? ` — the first ${fmtN(total)} are listed here; the rest followed the same brute-force order.` : ", all listed in the order they were tried."}
              {g.caught ? " The highlighted one is your secret." : ""}
            </p>
            <div className="ranges">
              {g.bounds.map(([si, st], i) => {
                const en = g.bounds[i + 1] ? g.bounds[i + 1][1] : g.n;
                return st < total ? (
                  <button key={i} type="button" onClick={() => setPage(Math.floor(st / PAGE))}>
                    {g.stages[si].name} · #{fmtN(st + 1)}–{fmtN(Math.min(en, g.n))}
                  </button>
                ) : null;
              })}
            </div>
            <div className="pager">
              <span className="sub">Guesses #{fmtN(from + 1)}–{fmtN(from + items.length)} · page {pg + 1} of {fmtN(pages)}</span>
              <input type="search" placeholder="Was it tried? Search a guess" style={{ flex: "1 1 200px", maxWidth: 280 }} aria-label="Search guesses"
                value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") search(); }} />
              <button type="button" className="btn ghost" onClick={() => setPage(Math.max(0, pg - 1))}>← Prev</button>
              <button type="button" className="btn ghost" onClick={() => setPage(Math.min(pages - 1, pg + 1))}>Next →</button>
              <button type="button" className="btn ghost" onClick={() => copyText(items.map((x, i) => `#${from + i + 1}  ${x}`).join("\n"), `Copied ${items.length} guesses`)}>Copy page</button>
            </div>
            <ol className="atts-list" start={from + 1}>
              {items.map((x, i) => {
                const n = from + i + 1;
                return <li key={n} className={g.caught && n === g.n ? "hit" : n - 1 === found ? "find1" : undefined}>{x}</li>;
              })}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
