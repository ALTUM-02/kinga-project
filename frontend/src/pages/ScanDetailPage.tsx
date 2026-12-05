import { useEffect, useState } from "react";
import { gql } from "../api/client";
import { SCAN } from "../api/queries";
import { Report, ResultCard } from "../components/Result";
import { KIND_LABEL } from "../lib/format";
import { Link } from "../lib/router";
import type { Scan } from "../types";

export default function ScanDetailPage({ id }: { id: string }) {
  const [scan, setScan] = useState<Scan | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");
  const [err, setErr] = useState("");
  useEffect(() => {
    gql<{ scan: Scan | null }>(SCAN, { id })
      .then((d) => {
        setScan(d.scan);
        setState(d.scan ? "ok" : "missing");
      })
      .catch((e: Error) => {
        setErr(e.message);
        setState("error");
      });
  }, [id]);
  return (
    <section>
      <div className="vh">
        <p><Link to="/history">← Back to history</Link></p>
        <h1>{scan ? `${KIND_LABEL[scan.kind] ?? scan.kind} check` : "Saved check"}</h1>
        {scan && <p>{scan.label} · {new Date(scan.createdAt).toLocaleString()}</p>}
      </div>
      {state === "loading" && <ResultCard result={null} busy emptyText="" />}
      {state === "missing" && <p className="ok">This check doesn't exist or belongs to someone else.</p>}
      {state === "error" && <div className="err" role="alert">{err}</div>}
      {scan && (
        <>
          <div style={{ maxWidth: 640 }}><ResultCard result={scan} emptyText="" /></div>
          <Report result={scan} />
        </>
      )}
    </section>
  );
}
