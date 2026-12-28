import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { getState, type Session } from "./store";
import { randomToken, safeEqual } from "@venison/core";

export const SESSION_COOKIE = "olenevod_session";
export const CSRF_COOKIE = "olenevod_csrf";
function sessionKey(token: string): string { return createHmac("sha256",process.env.SESSION_SECRET || "local-demo-only").update(token).digest("hex"); }

export function createSession(email: string, role: "OWNER" | "MANAGER"): { session: Session; csrf: string } {
  const state = getState();
  for (const [key, entry] of state.sessions) if (Date.now() - entry.createdAt > 8 * 60 * 60 * 1000) state.sessions.delete(key);
  const token = randomToken(32);
  const csrf = randomToken(24);
  const session: Session = { token, email, role, createdAt: Date.now() };
  getState().sessions.set(sessionKey(token), {...session,token:""});
  // store csrf alongside in a synthetic map entry keyed by token+csrf
  getState().sessions.set(`csrf:${sessionKey(token)}`, { token: csrf, email, role, createdAt: Date.now() });
  return { session, csrf };
}

export async function getSession(): Promise<Session | undefined> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return undefined;
  const state = getState();
  const session = state.sessions.get(sessionKey(token));
  if (!session || Date.now() - session.createdAt > 8 * 60 * 60 * 1000) {
    state.sessions.delete(sessionKey(token));
    state.sessions.delete(`csrf:${sessionKey(token)}`);
    return undefined;
  }
  const admin = state.admins.find((entry) => entry.email === session.email);
  if (!admin || admin.role !== session.role) return undefined;
  return session;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    getState().sessions.delete(sessionKey(token));
    getState().sessions.delete(`csrf:${sessionKey(token)}`);
  }
}

export async function checkCsrf(req: Request): Promise<boolean> {
  const jar = await cookies();
  const cookieCsrf = jar.get(CSRF_COOKIE)?.value;
  const headerCsrf = req.headers.get("x-csrf-token");
  if (!cookieCsrf || !headerCsrf) return false;
  if (!safeEqual(cookieCsrf, headerCsrf)) return false;
  // Bind CSRF to the server-side session: the token must be the one issued
  // at login for this session (not any double-submit value a client invents).
  const sessionToken = jar.get(SESSION_COOKIE)?.value;
  if (!sessionToken) return false;
  const stored = getState().sessions.get(`csrf:${sessionKey(sessionToken)}`);
  return Boolean(stored && safeEqual(stored.token, headerCsrf));
}

export async function requireRole(...roles: Array<"OWNER" | "MANAGER">): Promise<Session> {
  const session = await getSession();
  if (!session || !roles.includes(session.role)) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}
