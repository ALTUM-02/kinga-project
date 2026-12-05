import type { ReactNode } from "react";
import type { ResultData } from "../types";
import { col, copyText, highlightSegments, level, reportText } from "../lib/format";
import RiskDial, { useCountUp } from "./RiskDial";

/** The reading card: dial, verdict, category breakdown, details and actions. */
export function ResultCard({ result, busy, secret, emptyText }: { result: ResultData | null; busy?: boolean; secret?: boolean; emptyText: string }) {
  if (busy)
    return (
      <div className="card empty" aria-live="polite">
        <div>
          <RiskDial risk={null} busy label="analyzing" />
          <p style={{ marginTop: 12 }}>Analyzing…</p>
        </div>
      </div>
    );
  if (!result)
    return (
      <div className="card empty">
        <div>
          <RiskDial risk={null} label="waiting" />
          <p style={{ marginTop: 12 }}>{emptyText}</p>
        </div>
      </div>
    );
  return <Reading key={(result.id ?? "") + result.risk + result.findings.length} result={result} secret={secret} />;
}

function Reading({ result: r, secret }: { result: ResultData; secret?: boolean }) {
  const pct = useCountUp(r.risk);
  const c = col(r.risk);
  const n = r.findings.length;
  return (
    <div className="card" aria-live="polite">
      <div className="dial">
        <RiskDial risk={r.risk} label={secret ? "crack risk" : "risk of harm"} />
        <div>
          <div className="pct" style={{ color: c }}>{secret ? Math.round(pct) : pct}%</div>
          <div className="verdict">{r.verdict}</div>
          <p className="sub">{r.summary}</p>
          <span className="chip" style={{ background: `color-mix(in oklab, ${c} 15%, transparent)`, color: c }}>
            {n ? `${n} warning sign${n > 1 ? "s" : ""}` : "No warning signs"}
          </span>
          {r.live && <span className="chip" style={{ background: "color-mix(in oklab, var(--safe) 15%, transparent)", color: "var(--safe)" }}>Live intel checked</span>}
        </div>
      </div>
      {!secret && r.categories.length > 0 && (
        <div className="bd">
          {r.categories.map((k) => (
            <div key={k.name}>
              <b>{k.name}</b>
              <span className="track"><i style={{ width: `${Math.max(k.score, 2)}%`, background: col(k.score) }} /></span>
              <span>{k.score}%</span>
            </div>
          ))}
        </div>
      )}
      {r.meta.length > 0 && (
        <dl className="meta">
          {r.meta.map((m, i) => (
            <MetaRow key={i} label={m.label} value={m.value} />
          ))}
        </dl>
      )}
      {!secret && (
        <div className="actions">
          <button type="button" className="btn ghost" onClick={() => copyText(reportText(r), "Report copied")}>Copy report</button>
        </div>
      )}
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  let body: ReactNode = value;
  if (label === "SHA-256")
    body = (
      <>
        <code>{value}</code>
        <br />
        <a href={`https://www.virustotal.com/gui/file/${value}`} target="_blank" rel="noopener noreferrer">Look up this fingerprint on VirusTotal →</a>
      </>
    );
  return (
    <>
      <dt>{label}</dt>
      <dd>{body}</dd>
    </>
  );
}

/** Findings, highlighted evidence and protection advice. */
export function Report({ result: r, secret }: { result: ResultData; secret?: boolean }) {
  return (
    <div className="report">
      <div className="card">
        <h2>Warning signs</h2>
        {r.findings.length ? (
          <ul className="find">
            {r.findings.map((f, i) => {
              const [lv, sev] = level(f.weight);
              const c = col(sev);
              return (
                <li key={i}>
                  <span className="dot" style={{ background: c }} />
                  <b>{f.title}</b>
                  <small style={{ background: `color-mix(in oklab, ${c} 14%, transparent)`, color: c }}>{lv}</small>
                  <p>{f.detail}</p>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="ok">
            {secret
              ? "No weaknesses found. Make sure it is unique to one account."
              : "No warning signs matched. That is a good sign, but not proof — scammers change tactics. If money or passwords are involved, still verify through an official channel."}
          </p>
        )}
      </div>
      <div className="stackcol">
        {r.evidence.trim() && (
          <div className="card">
            <h2>Evidence</h2>
            <pre className="ev">
              {highlightSegments(r.evidence, r.highlights).map((s, i) => (s.m ? <mark key={i}>{s.t}</mark> : <span key={i}>{s.t}</span>))}
            </pre>
            <p className="note">Highlighted: the words and links that raised the score.</p>
          </div>
        )}
        <div className="card">
          <h2>How to protect yourself</h2>
          <ol className="tips">
            {r.tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

/** Page frame shared by every tool. */
export function ToolShell(props: {
  title: string;
  intro: ReactNode;
  form: ReactNode;
  result: ResultData | null;
  busy?: boolean;
  error?: string;
  secret?: boolean;
  emptyText?: string;
}) {
  const { title, intro, form, result, busy, error, secret, emptyText = "Run a check to see the risk score." } = props;
  return (
    <section>
      <div className="vh">
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
      <div className="tool-grid">
        <div className="card">
          {form}
          {error && <div className="err" role="alert">{error}</div>}
        </div>
        <div className="res-slot">
          <ResultCard result={result} busy={busy} secret={secret} emptyText={emptyText} />
        </div>
      </div>
      {result && !busy && <Report result={result} secret={secret} />}
    </section>
  );
}

export function LiveToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="live">
      <label className="check">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
        Live threat-intel check
      </label>
      <small>Also checks domain age and, when configured on the server, Google Safe Browsing and VirusTotal. Slower.</small>
    </div>
  );
}
