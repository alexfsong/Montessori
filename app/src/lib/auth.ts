// Sign-in logic (D31). Pure: the database sits behind AuthStore, so tests use a memory store.
import { createHash, randomBytes } from "node:crypto";
import { allowed } from "./secret";

export const SESSION_DAYS = 30;
export const CHALLENGE_MINUTES = 5;
export const FAIL_LIMIT = 5;
export const FAIL_WINDOW_MINUTES = 15;
export const COOKIE = "__Host-session";

export type Purpose = "register" | "login";

export interface AuthStore {
  createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void>;
  findSession(tokenHash: string): Promise<{ userId: string; expiresAt: Date } | null>;
  deleteSession(tokenHash: string): Promise<void>;
  saveChallenge(purpose: Purpose, challenge: string, expiresAt: Date): Promise<string>;
  /** Returns the challenge once, then it is gone. */
  takeChallenge(id: string, purpose: Purpose): Promise<{ challenge: string; expiresAt: Date } | null>;
  addFailure(at: Date): Promise<void>;
  failuresSince(since: Date): Promise<number>;
}

const minutes = (n: number) => n * 60_000;
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startLogin(store: AuthStore, userId: string, now = new Date()): Promise<{ token: string; expires: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await store.createSession(hashToken(token), userId, expires);
  return { token, expires };
}

/** The signed-in user's id, or null. Expired sessions are deleted. */
export async function userForToken(store: AuthStore, token: string | undefined, now = new Date()): Promise<string | null> {
  if (!token) return null;
  const h = hashToken(token);
  const row = await store.findSession(h);
  if (!row) return null;
  if (row.expiresAt.getTime() <= now.getTime()) {
    await store.deleteSession(h);
    return null;
  }
  return row.userId;
}

export const endLogin = (store: AuthStore, token: string) => store.deleteSession(hashToken(token));

export async function newChallenge(store: AuthStore, purpose: Purpose, challenge: string, now = new Date()) {
  return store.saveChallenge(purpose, challenge, new Date(now.getTime() + minutes(CHALLENGE_MINUTES)));
}

export async function consumeChallenge(store: AuthStore, id: string, purpose: Purpose, now = new Date()): Promise<string | null> {
  const row = await store.takeChallenge(id, purpose);
  if (!row || row.expiresAt.getTime() <= now.getTime()) return null;
  return row.challenge;
}

export type SetupCheck = "ok" | "wrong" | "locked";

/** Checks the secret typed on /setup. Five failures in 15 minutes lock every try, right or wrong. */
export async function checkSetupSecret(store: AuthStore, secret: string, now = new Date()): Promise<SetupCheck> {
  const since = new Date(now.getTime() - minutes(FAIL_WINDOW_MINUTES));
  if ((await store.failuresSince(since)) >= FAIL_LIMIT) return "locked";
  if (allowed(secret)) return "ok";
  await store.addFailure(now);
  return "wrong";
}

/** Mutating requests must come from the app's own origin. A missing Origin is refused too. */
export function sameOrigin(origin: string | null, expected: string): boolean {
  return !!origin && origin === expected;
}

export interface Relying { rpID: string; origin: string }

/** From env. Production must set both; elsewhere they come from the request host. */
export function relyingParty(env: Record<string, string | undefined>, reqUrl: string): Relying {
  const rpID = env.WEBAUTHN_RP_ID;
  const origin = env.WEBAUTHN_ORIGIN;
  if (rpID && origin) return { rpID, origin };
  if (env.VERCEL_ENV === "production" || env.NODE_ENV === "production") {
    throw new Error("WEBAUTHN_RP_ID and WEBAUTHN_ORIGIN must be set in production");
  }
  const u = new URL(reqUrl);
  return { rpID: rpID ?? u.hostname, origin: origin ?? u.origin };
}

export function cookieOptions(expires: Date) {
  return { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", expires };
}
