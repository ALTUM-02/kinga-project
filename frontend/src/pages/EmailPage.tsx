import { useEffect, useState, type FormEvent } from "react";
import { ANALYZE_EMAIL } from "../api/queries";
import { LiveToggle, ToolShell } from "../components/Result";
import { SAMPLES } from "../lib/content";
import { take } from "../lib/handoff";
import { useScan } from "../lib/useScan";

export default function EmailPage() {
  const { result, busy, error, run, clear } = useScan("email");
  const [raw, setRaw] = useState("");
  const [live, setLive] = useState(false);
  const analyze = (text = raw) => text.trim() && run(ANALYZE_EMAIL, { raw: text, live }, "analyzeEmail");

  useEffect(() => {
    const h = take("email");
    if (h) {
      setRaw(h.value);
      if (h.run) void analyze(h.value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void analyze();
  };
  return (
    <ToolShell title="Email check" result={result} busy={busy} error={error}
      intro="Paste the full email. Headers make the result far more accurate — in Gmail use ⋮ → Show original, in Outlook File → Properties."
      form={
        <form onSubmit={submit}>
          <label htmlFor="em">Email source or text</label>
          <textarea id="em" spellCheck={false} value={raw} onChange={(e) => setRaw(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(e); }} />
          <LiveToggle value={live} onChange={setLive} />
          <div className="actions">
            <button className="btn" disabled={busy}>Analyze email</button>
            <button type="button" className="btn ghost" onClick={() => setRaw(SAMPLES.email)}>Load sample</button>
            <button type="button" className="btn ghost" onClick={() => { setRaw(""); clear(); }}>Clear</button>
            <span className="kbd">Ctrl + Enter</span>
          </div>
        </form>
      }
    />
  );
}
