import { useState } from "react";
import { ANALYZE_FILE } from "../api/queries";
import DropZone from "../components/DropZone";
import { LiveToggle, ToolShell } from "../components/Result";
import { SAMPLES } from "../lib/content";
import { useScan } from "../lib/useScan";

const MAX_MB = 15;

const toBase64 = (f: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("Could not read the file."));
    r.readAsDataURL(f);
  });

export default function FilePage() {
  const { result, busy, error, run, setError } = useScan("file");
  const [live, setLive] = useState(true);

  const scan = async (f: File) => {
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`Files up to ${MAX_MB} MB can be scanned.`);
      return;
    }
    try {
      const contentBase64 = await toBase64(f);
      await run(ANALYZE_FILE, { name: f.name, contentBase64, live }, "analyzeFile");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ToolShell title="File & virus check" result={result} busy={busy} error={error}
      intro="Finds disguised programs, Office macros, malicious PDF actions, ransomware and dropper code. With live intel on, the file's SHA-256 fingerprint is checked against VirusTotal."
      form={
        <div>
          <DropZone title="Drop a file or choose one" hint={`Documents, PDFs, archives, scripts, APKs, programs — up to ${MAX_MB} MB`} onFile={(f) => void scan(f)} />
          <p className="note">The file is sent securely to your Kinga server for analysis and is not stored — only the report is saved to your history.</p>
          <LiveToggle value={live} onChange={setLive} />
          <div className="actions">
            <button type="button" className="btn ghost" disabled={busy}
              onClick={() => void scan(new File([SAMPLES.fileBody], SAMPLES.fileName, { type: "text/javascript" }))}>Try a sample malicious script</button>
          </div>
        </div>
      }
    />
  );
}
