import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getToken, gql, setToken } from "../api/client";
import { LOGIN, LOGOUT, ME, REGISTER } from "../api/queries";
import type { User } from "../types";

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<number>;
  register: (username: string, email: string, password: string) => Promise<number>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);
type AuthResult = { token: string; claimedScans: number; user: User };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    gql<{ me: User | null }>(ME)
      .then((d) => {
        if (!d.me) setToken(null);
        setUser(d.me);
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  const finish = (r: AuthResult) => {
    setToken(r.token);
    setUser(r.user);
    return r.claimedScans;
  };
  const login = useCallback(async (username: string, password: string) => finish((await gql<{ login: AuthResult }>(LOGIN, { username, password })).login), []);
  const register = useCallback(
    async (username: string, email: string, password: string) => finish((await gql<{ register: AuthResult }>(REGISTER, { username, email, password })).register),
    [],
  );
  const logout = useCallback(async () => {
    try {
      await gql(LOGOUT);
    } catch {
      /* token may already be gone */
    }
    setToken(null);
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, ready, login, register, logout }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}
