import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkSetupSecret, hashToken, newChallenge, relyingParty, sameOrigin, startLogin, consumeChallenge, userForToken,
  type AuthStore, type Purpose,
} from "./auth";

const SECRET = "s".repeat(40);
process.env.MCP_SECRET = SECRET;

function memory() {
  const sessions = new Map<string, { userId: string; expiresAt: Date }>();
  const challenges = new Map<string, { purpose: Purpose; challenge: string; expiresAt: Date }>();
  const fails: Date[] = [];
  let n = 0;
  const store: AuthStore = {
    async createSession(h, userId, expiresAt) { sessions.set(h, { userId, expiresAt }); },
    async findSession(h) { return sessions.get(h) ?? null; },
    async deleteSession(h) { sessions.delete(h); },
    async saveChallenge(purpose, challenge, expiresAt) { const id = `c${++n}`; challenges.set(id, { purpose, challenge, expiresAt }); return id; },
    async takeChallenge(id, purpose) {
      const c = challenges.get(id);
      if (!c || c.purpose !== purpose) return null;
      challenges.delete(id);
      return c;
    },
    async addFailure(at) { fails.push(at); },
    async failuresSince(since) { return fails.filter((f) => f >= since).length; },
  };
  return { store, sessions, challenges };
}

const T = new Date("2026-01-01T00:00:00Z");
const after = (ms: number) => new Date(T.getTime() + ms);

test("auth: token is stored only as a hash", async () => {
  const m = memory();
  const { token } = await startLogin(m.store, "u1", T);
  assert.ok(!m.sessions.has(token));
  assert.ok(m.sessions.has(hashToken(token)));
  assert.equal(await userForToken(m.store, token, T), "u1");
});

test("auth: expired or deleted login session is rejected", async () => {
  const m = memory();
  const { token } = await startLogin(m.store, "u1", T);
  assert.equal(await userForToken(m.store, token, after(31 * 86_400_000)), null);
  assert.equal(m.sessions.size, 0);
  const b = await startLogin(m.store, "u1", T);
  m.sessions.delete(hashToken(b.token));
  assert.equal(await userForToken(m.store, b.token, T), null);
  assert.equal(await userForToken(m.store, undefined, T), null);
  assert.equal(await userForToken(m.store, "made-up", T), null);
});

test("auth: challenge works once and expires after 5 minutes", async () => {
  const m = memory();
  const id = await newChallenge(m.store, "login", "abc", T);
  assert.equal(await consumeChallenge(m.store, id, "login", after(60_000)), "abc");
  assert.equal(await consumeChallenge(m.store, id, "login", after(60_000)), null);
  const late = await newChallenge(m.store, "login", "xyz", T);
  assert.equal(await consumeChallenge(m.store, late, "login", after(5 * 60_000)), null);
  const wrongPurpose = await newChallenge(m.store, "login", "q", T);
  assert.equal(await consumeChallenge(m.store, wrongPurpose, "register", T), null);
});

test("auth: setup refuses a wrong secret and throttles after 5 failures", async () => {
  const m = memory();
  for (let i = 0; i < 5; i++) assert.equal(await checkSetupSecret(m.store, "nope", after(i * 1000)), "wrong");
  assert.equal(await checkSetupSecret(m.store, "nope", after(10_000)), "locked");
  assert.equal(await checkSetupSecret(m.store, SECRET, after(10_000)), "locked"); // even the right one
  assert.equal(await checkSetupSecret(m.store, SECRET, after(16 * 60_000)), "ok");
});

test("auth: setup accepts MCP_SECRET", async () => {
  const m = memory();
  assert.equal(await checkSetupSecret(m.store, SECRET, T), "ok");
});

test("auth: sign-in cannot register a new credential", async () => {
  // A login challenge is not accepted where a register challenge is needed.
  const m = memory();
  const id = await newChallenge(m.store, "login", "abc", T);
  assert.equal(await consumeChallenge(m.store, id, "register", T), null);
});

test("auth: mutating request with a foreign Origin is refused", () => {
  const me = "https://montessori-gilt.vercel.app";
  assert.equal(sameOrigin(me, me), true);
  assert.equal(sameOrigin("https://evil.example", me), false);
  assert.equal(sameOrigin(null, me), false);
});

test("auth: rpId and origin come from env, and are required in production", () => {
  const url = "http://localhost:3000/x";
  assert.deepEqual(relyingParty({ WEBAUTHN_RP_ID: "a.app", WEBAUTHN_ORIGIN: "https://a.app" }, url), { rpID: "a.app", origin: "https://a.app" });
  assert.deepEqual(relyingParty({}, url), { rpID: "localhost", origin: "http://localhost:3000" });
  assert.throws(() => relyingParty({ VERCEL_ENV: "production" }, url));
  assert.throws(() => relyingParty({ NODE_ENV: "production", WEBAUTHN_RP_ID: "a.app" }, url));
});

test("mcp and retention routes still check only the secret", async () => {
  const { GET } = await import("../app/api/retention/[secret]/route");
  const ctx = { params: Promise.resolve({ secret: "wrong" }) };
  // A login cookie does not open it, and no cookie is needed when the secret is right (the right secret reaches the database, so it is not run here).
  for (const headers of [{} as Record<string, string>, { cookie: "__Host-session=anything" }]) {
    const r = await GET(new Request("http://x/api/retention/wrong", { headers }), ctx);
    assert.equal(r.status, 404);
  }
  const src = (await import("node:fs")).readFileSync(new URL("../app/api/retention/[secret]/route.ts", import.meta.url), "utf8");
  assert.ok(!/session|cookie/i.test(src));
});
