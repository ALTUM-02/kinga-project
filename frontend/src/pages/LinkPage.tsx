import { useEffect, useState, type FormEvent } from "react";
import { ANALYZE_LINK } from "../api/queries";
import { LiveToggle, ToolShell } from "../components/Result";
import { SAMPLES } from "../lib/content";
import { take } from "../lib/handoff";
import { useScan } from "../lib/useScan";

export default function LinkPage() {
  const { result, busy, error, run, clear } = useScan("link");
  const [url, setUrl] = useState("");
  const [live, setLive] = useState(true);
  const analyze = (u = url) => u.trim() && run(ANALYZE_LINK, { url: u.trim(), live }, "analyzeLink");

  useEffect(() => {
    const h = take("link");
    if (h) {
      setUrl(h.value.trim());
      if (h.run) void analyze(h.value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ToolShell title="Link check" result={result} busy={busy} error={error}
      intro="Kinga inspects the address — it never opens the page itself, so checking is always safe."
      form={
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void analyze(); }}>
          <label htmlFor="ul">Link or web address</label>
          <input id="ul" type="text" autoComplete="off" spellCheck={false} placeholder="https://example.com/login" value={url} onChange={(e) => setUrl(e.target.value)} />
          <LiveToggle value={live} onChange={setLive} />
          <div className="actions">
            <button className="btn" disabled={busy}>Analyze link</button>
            <button type="button" className="btn ghost" onClick={() => setUrl(SAMPLES.link)}>Load sample</button>
            <button type="button" className="btn ghost" onClick={() => { setUrl(""); clear(); }}>Clear</button>
          </div>
        </form>
      }
    />
  );
}
