import { useEffect, useState, type FormEvent } from "react";
import { ANALYZE_QR } from "../api/queries";
import DropZone from "../components/DropZone";
import { LiveToggle, ToolShell } from "../components/Result";
import { SAMPLES } from "../lib/content";
import { toast } from "../lib/format";
import { useScan } from "../lib/useScan";

async function decodeQr(file: File): Promise<string | null> {
  const { default: jsQR } = await import("jsqr");
  const bmp = await createImageBitmap(file);
  const sc = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(bmp.width * sc);
  cv.height = Math.round(bmp.height * sc);
  const cx = cv.getContext("2d");
  if (!cx) return null;
  cx.drawImage(bmp, 0, 0, cv.width, cv.height);
  const d = cx.getImageData(0, 0, cv.width, cv.height);
  const code = jsQR(d.data, cv.width, cv.height, { inversionAttempts: "attemptBoth" });
  return code?.data || null;
}

export default function QrPage() {
  const { result, busy, error, run, clear, setError } = useScan("qr");
  const [content, setContent] = useState("");
  const [preview, setPreview] = useState("");
  const [live, setLive] = useState(true);
  const analyze = (c = content) => c.trim() && run(ANALYZE_QR, { content: c.trim(), live }, "analyzeQr");

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const onImage = async (f: File) => {
    setPreview(URL.createObjectURL(f));
    try {
      const data = await decodeQr(f);
      if (!data) {
        toast("No QR code found — try a sharper, closer photo");
        return;
      }
      setContent(data);
      void analyze(data);
    } catch {
      setError("Could not read this image. Paste the QR text instead.");
    }
  };

  return (
    <ToolShell title="QR code check" result={result} busy={busy} error={error}
      intro="Scammers stick fake QR codes on posters, parking meters and payment stands. Upload a photo or screenshot — Kinga decodes it and checks where it really leads."
      form={
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void analyze(); }}>
          <DropZone title="Drop a QR image or choose one" hint="PNG or JPG photo or screenshot — decoded on your device" accept="image/*" onFile={(f) => void onImage(f)} />
          {preview && <img className="qrprev" src={preview} alt="Uploaded QR code" />}
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="qtxt">…or paste the text a QR scanner showed you</label>
            <input id="qtxt" type="text" spellCheck={false} value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <LiveToggle value={live} onChange={setLive} />
          <div className="actions">
            <button className="btn" disabled={busy}>Analyze QR content</button>
            <button type="button" className="btn ghost" onClick={() => { setContent(SAMPLES.qr); setPreview(""); }}>Load sample</button>
            <button type="button" className="btn ghost" onClick={() => { setContent(""); setPreview(""); clear(); }}>Clear</button>
          </div>
        </form>
      }
    />
  );
}
