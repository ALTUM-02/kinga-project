import { useMemo, useState } from "react";
import { ToolShell } from "../components/Result";
import { analyzePassword } from "../lib/password";
import { sendToGame } from "../lib/gameBridge";
import { Link } from "../lib/router";

export default function PasswordPage() {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const result = useMemo(() => (pw ? analyzePassword(pw) : null), [pw]);
  return (
    <ToolShell title="Password strength" result={result} secret emptyText="Start typing to see the strength."
      intro="See how long your password would survive an attack. It is checked only on your device — it is never sent to the server, saved, or added to history."
      form={
        <form onSubmit={(e) => e.preventDefault()} autoComplete="off">
          <label htmlFor="pw">Password</label>
          <input id="pw" type={show ? "text" : "password"} autoComplete="new-password" spellCheck={false} value={pw} onChange={(e) => setPw(e.target.value)} />
          <label className="check" style={{ marginTop: 10 }}><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label>
          <p className="note">Updates as you type.</p>
          <div className="actions">
            <Link className="btn ghost" to="/game" onClick={() => sendToGame("password", pw)}>Try to catch it in the game →</Link>
          </div>
        </form>
      }
    />
  );
}
