import { useState, type FormEvent } from "react";
import PatternGrid from "../components/PatternGrid";
import { ToolShell } from "../components/Result";
import { toast } from "../lib/format";
import { sendToGame } from "../lib/gameBridge";
import { analyzePattern, parsePattern } from "../lib/pattern";
import { Link } from "../lib/router";
import type { ResultData } from "../types";

export default function PatternPage() {
  const [seq, setSeq] = useState<number[]>([]);
  const [text, setText] = useState("");
  const [result, setResult] = useState<ResultData | null>(null);

  const analyze = (s: number[]) => {
    if (s.length < 4) {
      toast("Draw at least 4 dots");
      return;
    }
    setResult(analyzePattern(s));
  };
  const change = (s: number[]) => {
    setSeq(s);
    setText(s.join("-"));
  };

  return (
    <ToolShell title="Pattern lock strength" result={result} secret emptyText="Draw a pattern of at least 4 dots."
      intro="Draw your phone's unlock pattern to see how many guesses — and how long — it would take someone holding your phone to unlock it. Checked on your device only; nothing is saved."
      form={
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); analyze(seq); }}>
          <PatternGrid value={seq} onChange={change} onEnd={(s) => { if (s.length) analyze(s); }} />
          <div className="field">
            <label htmlFor="pt1">…or type the dots in order (1–9, left to right, top to bottom)</label>
            <input id="pt1" type="text" inputMode="numeric" autoComplete="off" placeholder="e.g. 1-5-9-6-3" value={text}
              onChange={(e) => { setText(e.target.value); setSeq(parsePattern(e.target.value)); }} />
          </div>
          <div className="actions">
            <button className="btn">Analyze pattern</button>
            <button type="button" className="btn ghost" onClick={() => { change([]); setResult(null); }}>Clear</button>
            <Link className="btn ghost" to="/game" onClick={() => sendToGame("pattern", seq.join("-"))}>Try to catch it in the game →</Link>
          </div>
        </form>
      }
    />
  );
}
