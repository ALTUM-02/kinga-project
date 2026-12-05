const API_URL = import.meta.env.VITE_API_URL || "/graphql/";
const TOKEN_KEY = "kinga-token";
const CID_KEY = "kinga-client-id";

let memoCid: string | null = null;

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** Anonymous browser id so history works before signing in. */
export function clientId(): string {
  if (memoCid) return memoCid;
  try {
    let c = localStorage.getItem(CID_KEY);
    if (!c) {
      c = crypto.randomUUID();
      localStorage.setItem(CID_KEY, c);
    }
    memoCid = c;
  } catch {
    memoCid = "anon-" + Math.random().toString(36).slice(2, 14);
  }
  return memoCid;
}

export class ApiError extends Error {}

export async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", "X-Client-Id": clientId() };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(API_URL, { method: "POST", headers, body: JSON.stringify({ query, variables }) });
  } catch {
    throw new ApiError("Cannot reach the Kinga server. Is the backend running?");
  }
  let body: { data?: T; errors?: { message: string }[] };
  try {
    body = await res.json();
  } catch {
    throw new ApiError(`Server error (${res.status}).`);
  }
  if (body.errors?.length) throw new ApiError(body.errors.map((e) => e.message).join(" "));
  if (!body.data) throw new ApiError("The server returned no data.");
  return body.data;
}
