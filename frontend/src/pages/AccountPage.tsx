import { useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { toast } from "../lib/format";
import { Link, useRouter } from "../lib/router";

export default function AccountPage() {
  const { user, login, register, logout } = useAuth();
  const { navigate } = useRouter();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (user)
    return (
      <section className="auth">
        <div className="vh"><h1>Your account</h1><p>Signed in as <b>{user.username}</b>{user.email ? ` (${user.email})` : ""}. Your checks are saved to your account and visible on any device.</p></div>
        <div className="actions">
          <Link className="btn" to="/history">Open history</Link>
          <button type="button" className="btn ghost" onClick={() => void logout().then(() => toast("Signed out"))}>Sign out</button>
        </div>
      </section>
    );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const claimed = tab === "login" ? await login(username, password) : await register(username, email, password);
      toast(claimed ? `Welcome! ${claimed} earlier check${claimed > 1 ? "s were" : " was"} added to your account.` : "Welcome to Kinga!");
      navigate("/");
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : String(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth">
      <div className="vh"><h1>{tab === "login" ? "Sign in" : "Create an account"}</h1><p>An account keeps your check history across phones and computers. Everything still works without one.</p></div>
      <form className="card" onSubmit={submit}>
        <div className="seg" role="group" aria-label="Account">
          <button type="button" aria-pressed={tab === "login"} onClick={() => setTab("login")}>Sign in</button>
          <button type="button" aria-pressed={tab === "register"} onClick={() => setTab("register")}>Create account</button>
        </div>
        <div className="field"><label htmlFor="u">Username</label><input id="u" type="text" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} /></div>
        {tab === "register" && <div className="field"><label htmlFor="e">Email (optional)</label><input id="e" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
        <div className="field">
          <label htmlFor="p">Password</label>
          <input id="p" type="password" autoComplete={tab === "login" ? "current-password" : "new-password"} required value={password} onChange={(e) => setPassword(e.target.value)} />
          {tab === "register" && <p className="note">At least 8 characters, not a common password. A passphrase works best.</p>}
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <div className="actions"><button className="btn" disabled={busy}>{busy ? "Please wait…" : tab === "login" ? "Sign in" : "Create account"}</button></div>
      </form>
    </section>
  );
}
