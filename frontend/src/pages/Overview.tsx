import { useEffect, useState, type FormEvent } from "react";
import { gql } from "../api/client";
import { STATS } from "../api/queries";
import Icon from "../components/Icon";
import Sparkline from "../components/Sparkline";
import { ago, toast, KIND_LABEL } from "../lib/format";
import { detectKind, handoff } from "../lib/handoff";
import { Link, useRouter } from "../lib/router";
import type { Stats } from "../types";

const TOOLS: [string, string, string, string][] = [
  ["/email", "email", "Email", "Forged senders, fake login links, dangerous attachments"],
  ["/sms", "sms", "SMS & WhatsApp", "Mobile-money, refund, prize and loan scams"],
  ["/link", "link", "Link", "Look-alike domains and hidden destinations"],
  ["/qr", "qr", "QR code", "Decode a QR code and check where it leads"],
  ["/app", "app", "Fake app", "Copycat apps and trojan permissions"],
  ["/file", "file", "File / virus", "Disguised programs, macros and ransomware"],
  ["/password", "password", "Password", "How long would it survive an attack?"],
  ["/pattern", "pattern", "Pattern lock", "How long to unlock your phone by guessing?"],
  ["/game", "game", "Try to catch me", "Watch a hacker attack your password or pattern, guess by guess"],
];

export default function Overview() {
  const { navigate } = useRouter();
  const [text, setText] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    gql<{ stats: Stats }>(STATS).then((d) => setStats(d.stats)).catch((e: Error) => setErr(e.message));
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const kind = detectKind(text);
    handoff(kind, text);
    toast("Detected: " + KIND_LABEL[kind]);
    navigate("/" + kind);
  };

  const tiles: [string, string][] = stats
    ? [[String(stats.total), "Checks run"], [String(stats.highRisk), "High-risk items caught"], [stats.total ? stats.averageRisk + "%" : "—", "Average risk"], [ago(stats.lastScanAt), "Last check"]]
    : [["—", "Checks run"], ["—", "High-risk items caught"], ["—", "Average risk"], ["—", "Last check"]];

  return (
    <section>
      <div className="vh">
        <h1>Is it safe? Check before you click, reply or install.</h1>
        <p>Scan emails, SMS, links, QR codes, apps, files and passwords. Each check gives a risk score from 0 to 100%, highlights the evidence and tells you exactly how to stay protected.</p>
      </div>
      <div className="ov">
        <form className="card quick" onSubmit={submit}>
          <h2>Quick scan</h2>
          <label htmlFor="qt">Paste anything — Kinga works out whether it's an email, SMS or link</label>
          <textarea id="qt" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Ndugu, nimekosea kutuma pesa kwenye M-Pesa yako…"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(e); }} />
          <div className="actions"><button className="btn">Scan now</button><span className="kbd">Ctrl + Enter</span></div>
        </form>
        <div className="card">
          <h2>Your recent risk levels</h2>
          <Sparkline values={stats?.trend ?? []} />
          <p className="sub">{err ? err : stats?.trend.length ? `Your last ${stats.trend.length} checks, oldest to newest. Higher means more dangerous.` : "Run a few checks and your risk trend will appear here."}</p>
        </div>
      </div>
      <div className="stats">
        {tiles.map(([v, l]) => (
          <div className="card stat" key={l}><div className="n">{v}</div><div className="l">{l}</div></div>
        ))}
      </div>
      <h2 style={{ marginTop: 8 }}>All tools</h2>
      <div className="tools">
        {TOOLS.map(([to, icon, name, blurb]) => (
          <Link className="card" to={to} key={to}>
            <Icon name={icon} />
            <div><b>{name}</b><span>{blurb}</span></div>
          </Link>
        ))}
      </div>
    </section>
  );
}
