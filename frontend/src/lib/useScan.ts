import { useCallback, useState } from "react";
import { gql } from "../api/client";
import type { Scan } from "../types";

/** Last result per tool, kept while the app is open so navigating back shows it again. */
const cache = new Map<string, Scan>();

export function useScan(kind: string) {
  const [result, setResult] = useState<Scan | null>(() => cache.get(kind) ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(
    async (query: string, variables: Record<string, unknown>, key: string) => {
      setBusy(true);
      setError("");
      try {
        const [data] = await Promise.all([
          gql<Record<string, { scan: Scan }>>(query, variables),
          new Promise((r) => setTimeout(r, 350)), // let the scan animation read as a scan
        ]);
        const scan = data[key].scan;
        cache.set(kind, scan);
        setResult(scan);
        if (window.innerWidth < 1080) setTimeout(() => document.querySelector(".res-slot")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [kind],
  );

  const clear = useCallback(() => {
    cache.delete(kind);
    setResult(null);
    setError("");
  }, [kind]);

  return { result, busy, error, run, clear, setError };
}
