import { useState, type FormEvent } from "react";
import { ANALYZE_APP } from "../api/queries";
import { ToolShell } from "../components/Result";
import { PERMS, SAMPLES } from "../lib/content";
import { useScan } from "../lib/useScan";

const EMPTY = { name: "", package: "", developer: "", category: "other", source: "play", downloads: "", rating: "", permissions: [] as string[] };

export default function AppPage() {
  const { result, busy, error, run, clear, setError } = useScan("app");
  const [d, setD] = useState(EMPTY);
  const set = (k: keyof typeof EMPTY, v: string) => setD((x) => ({ ...x, [k]: v }));
  const toggle = (id: string) => setD((x) => ({ ...x, permissions: x.permissions.includes(id) ? x.permissions.filter((p) => p !== id) : [...x.permissions, id] }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!d.name && !d.package && !d.permissions.length) {
      setError("Enter at least the app name, package or permissions.");
      return;
    }
    void run(ANALYZE_APP, {
      input: {
        name: d.name, package: d.package, developer: d.developer, category: d.category, source: d.source, permissions: d.permissions,
        downloads: d.downloads === "" ? null : Number(d.downloads), rating: d.rating === "" ? null : Number(d.rating),
      },
    }, "analyzeApp");
  };

  return (
    <ToolShell title="Fake app check" result={result} busy={busy} error={error}
      intro="Describe the app and the permissions it asks for. Kinga spots copycats, modified apps and banking-trojan permission patterns."
      form={
        <form onSubmit={submit}>
          <div className="row">
            <div><label htmlFor="an">App name</label><input id="an" type="text" value={d.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div><label htmlFor="ap">Package name (Android)</label><input id="ap" type="text" spellCheck={false} placeholder="com.company.app" value={d.package} onChange={(e) => set("package", e.target.value)} /></div>
          </div>
          <div className="row">
            <div><label htmlFor="ad">Developer / publisher</label><input id="ad" type="text" value={d.developer} onChange={(e) => set("developer", e.target.value)} /></div>
            <div>
              <label htmlFor="ac">Kind of app</label>
              <select id="ac" value={d.category} onChange={(e) => set("category", e.target.value)}>
                <option value="other">Other</option><option value="messaging">Messaging</option><option value="social">Social media</option>
                <option value="banking">Banking / mobile money</option><option value="loan">Loan / credit</option><option value="game">Game</option>
                <option value="utility">Utility (torch, cleaner, scanner)</option><option value="vpn">VPN / proxy</option>
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="as">Where did it come from?</label>
              <select id="as" value={d.source} onChange={(e) => set("source", e.target.value)}>
                <option value="play">Google Play Store</option><option value="appstore">Apple App Store</option><option value="official">Company's own website</option>
                <option value="third">Third-party APK site</option><option value="msg">Link sent by WhatsApp / SMS / email</option><option value="unknown">Not sure</option>
              </select>
            </div>
            <div className="row" style={{ margin: 0, gap: 10 }}>
              <div><label htmlFor="adl">Downloads</label><input id="adl" type="number" min={0} inputMode="numeric" value={d.downloads} onChange={(e) => set("downloads", e.target.value)} /></div>
              <div><label htmlFor="ar">Rating</label><input id="ar" type="number" min={0} max={5} step={0.1} inputMode="decimal" value={d.rating} onChange={(e) => set("rating", e.target.value)} /></div>
            </div>
          </div>
          <label>Permissions it asks for</label>
          <div className="perms">
            {PERMS.map(([id, label]) => (
              <label className="check" key={id}><input type="checkbox" checked={d.permissions.includes(id)} onChange={() => toggle(id)} />{label}</label>
            ))}
          </div>
          <div className="actions">
            <button className="btn" disabled={busy}>Analyze app</button>
            <button type="button" className="btn ghost" onClick={() => setD({ ...EMPTY, ...SAMPLES.app })}>Load sample</button>
            <button type="button" className="btn ghost" onClick={() => { setD(EMPTY); clear(); }}>Clear</button>
          </div>
        </form>
      }
    />
  );
}
