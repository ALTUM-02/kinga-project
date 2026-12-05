import type { ReactNode } from "react";
import { useAuth } from "../context/AuthContext";
import { Link, NavLink } from "../lib/router";
import Icon, { Logo } from "./Icon";

export const NAV: ([string, string, string] | null)[] = [
  ["/", "overview", "Overview"],
  ["/email", "email", "Email"],
  ["/sms", "sms", "SMS & WhatsApp"],
  ["/link", "link", "Link"],
  ["/qr", "qr", "QR code"],
  ["/app", "app", "Fake app"],
  ["/file", "file", "File / virus"],
  ["/password", "password", "Password"],
  ["/pattern", "pattern", "Pattern lock"],
  ["/game", "game", "Try to catch me"],
  null,
  ["/history", "history", "History"],
  ["/learn", "learn", "Learn & quiz"],
];

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <div className="shell">
      <aside className="side">
        <Link className="logo" to="/" aria-label="Kinga overview">
          <Logo />
          <span>Kinga</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((n, i) =>
            n ? (
              <NavLink key={n[0]} to={n[0]}>
                <Icon name={n[1]} />
                {n[2]}
              </NavLink>
            ) : (
              <div key={"sep" + i} className="sep" />
            ),
          )}
          <NavLink to="/account" className="mobile-only">
            <Icon name="user" />
            {user ? user.username : "Sign in"}
          </NavLink>
        </nav>
        <div className="acct">
          {user ? (
            <>
              <b>Signed in as {user.username}</b>
              Your history syncs across devices. <button type="button" onClick={() => void logout()}>Sign out</button>
            </>
          ) : (
            <>
              <b>Private by design</b>
              Passwords and patterns never leave your device. <Link to="/account">Sign in</Link> to keep history across devices.
            </>
          )}
        </div>
      </aside>
      <main>{children}</main>
    </div>
  );
}
