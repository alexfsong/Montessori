import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { guardOwner, guardSession, type GuardDeps } from "./route-guard";

const ENV = { WEBAUTHN_RP_ID: "x.test", WEBAUTHN_ORIGIN: "https://x.test" };
const SID = "11111111-1111-1111-1111-111111111111";
const req = (origin?: string) => new Request("https://x.test/api/sessions/" + SID, { method: "POST", headers: origin ? { origin } : {} });
const deps = (owner: string | null): GuardDeps<{ id: string }> => ({
  owner: async () => owner,
  session: async (uid, id) => (uid === "owner" && id === SID ? { id } : null),
  env: ENV,
});
const status = (r: unknown) => (r instanceof Response ? r.status : "ok");

test("no cookie: 401; wrong or missing Origin on a mutating call: 403, checked first", async () => {
  assert.equal(status(await guardSession(req("https://x.test"), SID, true, deps(null))), 401);
  assert.equal(status(await guardSession(req("https://evil.test"), SID, true, deps("owner"))), 403);
  assert.equal(status(await guardSession(req(), SID, true, deps("owner"))), 403);
  assert.equal(status(await guardSession(req("https://evil.test"), SID, true, deps(null))), 403);
});

test("reads need no Origin but still need the owner", async () => {
  assert.equal(status(await guardSession(req(), SID, false, deps(null))), 401);
  assert.equal(status(await guardSession(req(), SID, false, deps("owner"))), "ok");
});

test("another user's, unknown and malformed session ids all give 404", async () => {
  assert.equal(status(await guardSession(req("https://x.test"), SID, true, deps("someone-else"))), 404);
  assert.equal(status(await guardSession(req("https://x.test"), "22222222-2222-2222-2222-222222222222", true, deps("owner"))), 404);
  assert.equal(status(await guardSession(req("https://x.test"), "../x", true, deps("owner"))), 404);
});

test("the owner with the right Origin gets their session", async () => {
  const g = await guardSession(req("https://x.test"), SID, true, deps("owner"));
  assert.ok(!(g instanceof Response));
  assert.equal(g.uid, "owner");
});

test("production without WEBAUTHN_* refuses mutating calls", async () => {
  const r = await guardOwner(req("https://x.test"), true, { owner: async () => "owner", env: { NODE_ENV: "production" } });
  assert.equal(status(r), 403);
});

// Every session route must go through the guard. A new route that skips it fails here.
test("every route under api/sessions uses the guard", () => {
  const root = join(__dirname, "../app/api/sessions");
  const files: string[] = [];
  const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : n === "route.ts" && files.push(p); } };
  walk(root);
  assert.ok(files.length >= 5, "found the session routes");
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    const isId = f.includes("[id]");
    assert.match(src, isId ? /requireOwnedSession\(req, /: /requireOwnerApi\(req/, f);
    assert.doesNotMatch(src, /requireOwnerApi\(req, false\)\s*;?\s*\n\s*if \(uid/ , f);
  }
});
