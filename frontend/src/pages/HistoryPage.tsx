import { useCallback, useEffect, useState } from "react";
import { gql } from "../api/client";
import { CLEAR_HISTORY, DELETE_SCAN, SCANS } from "../api/queries";
import { useAuth } from "../context/AuthContext";
import { ago, col, KIND_LABEL, toast } from "../lib/format";
import { Link } from "../lib/router";
import type { Scan } from "../types";

const LIMIT = 25;
type Row = Pick<Scan, "id" | "kind" | "label" | "risk" | "verdict" | "createdAt" | "live">;

export default function HistoryPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await gql<{ scans: { total: number; items: Row[] } }>(SCANS, { kind: kind || null, search: search || null, limit: LIMIT, offset });
      setItems(d.scans.items);
      setTotal(d.scans.total);
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [kind, search, offset]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load, user]);

  const remove = async (id: string) => {
    await gql(DELETE_SCAN, { id });
    toast("Check deleted");
    void load();
  };
  const clearAll = async () => {
    const d = await gql<{ clearHistory: { deleted: number } }>(CLEAR_HISTORY);
    toast(`Deleted ${d.clearHistory.deleted} checks`);
    setConfirmClear(false);
    setOffset(0);
    void load();
  };

  return (
    <section>
      <div className="vh">
        <h1>History</h1>
        <p>{user ? "Every check you've run, synced to your account." : "Checks from this browser. Sign in to keep them across devices — checks you've already run will move into your account."} Passwords and patterns are never stored.</p>
      </div>
      <div className="card">
        <div className="hbar">
          <input type="search" placeholder="Search checks" aria-label="Search checks" value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0); }} />
          <select aria-label="Filter by type" value={kind} onChange={(e) => { setKind(e.target.value); setOffset(0); }}>
            <option value="">All types</option>
            {["email", "sms", "link", "qr", "app", "file"].map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
          {confirmClear ? (
            <>
              <button type="button" className="btn" onClick={() => void clearAll()}>Yes, delete all</button>
              <button type="button" className="btn ghost" onClick={() => setConfirmClear(false)}>Cancel</button>
            </>
          ) : (
            <button type="button" className="btn ghost" disabled={!total} onClick={() => setConfirmClear(true)}>Clear history</button>
          )}
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        {!err && !loading && !items.length && <p className="ok">{search || kind ? "No checks match your search." : "No checks yet. Run any tool and it will appear here."}</p>}
        {items.length > 0 && (
          <div className="scroll">
            <table className="hist stack">
              <thead><tr><th>Type</th><th>What was checked</th><th>When</th><th>Verdict</th><th style={{ textAlign: "right" }}>Risk</th><th></th></tr></thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td data-l="Type">{KIND_LABEL[s.kind] ?? s.kind}</td>
                    <td data-l="Checked">{s.label}</td>
                    <td data-l="When" className="when">{ago(s.createdAt)}</td>
                    <td data-l="Verdict">{s.verdict}</td>
                    <td data-l="Risk" className="n" style={{ color: col(s.risk) }}>{s.risk}%</td>
                    <td data-l="">
                      <Link className="linkbtn" to={`/history/${s.id}`}>Open</Link>
                      <button type="button" className="linkbtn danger" onClick={() => void remove(s.id)} aria-label={`Delete check ${s.label}`}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > LIMIT && (
          <div className="pager" style={{ marginTop: 14 }}>
            <span className="sub">{offset + 1}–{Math.min(offset + LIMIT, total)} of {total}</span>
            <button type="button" className="btn ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LIMIT))}>← Newer</button>
            <button type="button" className="btn ghost" disabled={offset + LIMIT >= total} onClick={() => setOffset(offset + LIMIT)}>Older →</button>
          </div>
        )}
      </div>
    </section>
  );
}
