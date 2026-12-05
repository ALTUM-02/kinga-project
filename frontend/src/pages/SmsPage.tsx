import { useEffect, useState, type FormEvent } from "react";
import { ANALYZE_SMS } from "../api/queries";
import { LiveToggle, ToolShell } from "../components/Result";
import { SAMPLES } from "../lib/content";
import { take } from "../lib/handoff";
import { useScan } from "../lib/useScan";

export default function SmsPage() {
  const { result, busy, error, run, clear } = useScan("sms");
  const [text, setText] = useState("");
  const [sender, setSender] = useState("");
  const [live, setLive] = useState(false);
  const analyze = (t = text, s = sender) => t.trim() && run(ANALYZE_SMS, { text: t, sender: s.trim(), live }, "analyzeSms");

  useEffect(() => {
    const h = take("sms");
    if (h) {
      setText(h.value);
      setSender("");
      if (h.run) void analyze(h.value, "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void analyze();
  };
  return (
    <ToolShell title="SMS & WhatsApp check" result={result} busy={busy} error={error}
      intro="Reads English and Kiswahili, and knows local mobile-money, loan, prize and refund scams."
      form={
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="sf">Sender (number or name shown)</label>
            <input id="sf" type="text" autoComplete="off" value={sender} onChange={(e) => setSender(e.target.value)} />
          </div>
          <label htmlFor="sm">Message text</label>
          <textarea id="sm" style={{ minHeight: 170 }} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(e); }} />
          <LiveToggle value={live} onChange={setLive} />
          <div className="actions">
            <button className="btn" disabled={busy}>Analyze message</button>
            <button type="button" className="btn ghost" onClick={() => { setText(SAMPLES.sms); setSender(SAMPLES.smsFrom); }}>Load sample</button>
            <button type="button" className="btn ghost" onClick={() => { setText(""); setSender(""); clear(); }}>Clear</button>
          </div>
        </form>
      }
    />
  );
}
