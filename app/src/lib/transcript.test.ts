import assert from "node:assert/strict";
import { test } from "node:test";
import { sessionPatch, canResume, contextWindow, effectiveStatus, needsFold, replyState, usable, type Turn } from "./transcript";

const now = new Date("2026-12-22T12:00:00Z");
const ago = (s: number) => new Date(now.getTime() - s * 1000);
let seq = 0;
const typed = (text: string, over: Partial<Turn> = {}): Turn => ({ seq: ++seq, role: "user", content: [{ type: "text", text }], status: "complete", clientId: `c${seq}`, createdAt: ago(10), ...over });
const reply = (text: string, over: Partial<Turn> = {}): Turn => ({ seq: ++seq, role: "assistant", content: [{ type: "text", text }], status: "complete", clientId: null, createdAt: ago(9), ...over });
const toolUse = (id: string): Turn => ({ seq: ++seq, role: "assistant", content: [{ type: "tool_use", id, name: "record_check", input: {} }], status: "complete", clientId: null, createdAt: ago(8) });
const toolResult = (id: string): Turn => ({ seq: ++seq, role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "{}" }], status: "complete", clientId: null, createdAt: ago(7) });

test("transcript: a streaming turn older than the limit counts as failed and is left out of the model context", () => {
  const old = reply("half", { status: "streaming", createdAt: ago(3600) });
  const fresh = reply("now", { status: "streaming", createdAt: ago(5) });
  assert.equal(effectiveStatus(old, now), "failed");
  assert.equal(effectiveStatus(fresh, now), "streaming");
  assert.deepEqual(usable([typed("hi"), old], now).map((t) => t.status), ["complete"]);
});

test("transcript: window keeps tool_use with its tool_result and starts on a user turn", () => {
  seq = 0;
  const t = [typed("a".repeat(400)), reply("q1"), typed("b".repeat(400)), toolUse("t1"), toolResult("t1"), reply("q2")];
  const w = contextWindow(t, 0, now, 150); // small budget forces a cut
  assert.equal(w.messages[0].role, "user");
  assert.ok(w.messages[0].content.some((b) => b.type === "text"));
  const ids = w.messages.flatMap((m) => m.content).filter((b) => b.type === "tool_use").map((b) => b.id);
  const res = w.messages.flatMap((m) => m.content).filter((b) => b.type === "tool_result").map((b) => b.tool_use_id);
  assert.deepEqual(ids, res);
});

test("transcript: a tool_use with no tool_result is left out", () => {
  seq = 0;
  const t = [typed("hi"), toolUse("t1"), reply("failed after", { status: "failed" })];
  assert.deepEqual(usable(t, now).map((x) => x.seq), [1]);
});

test("transcript: older turns fold into the summary and the full list is untouched", () => {
  seq = 0;
  const all: Turn[] = [];
  for (let i = 0; i < 150; i++) all.push(typed(`answer ${i} ` + "x".repeat(300)), reply(`question ${i} ` + "y".repeat(300)));
  const copy = JSON.stringify(all);
  const w = contextWindow(all, 0, now);
  assert.ok(w.messages.length < all.length);
  assert.ok(w.unsummarised.length > 0 && needsFold(w));
  assert.equal(JSON.stringify(all), copy);
  // after folding, the summary covers them and they are not sent again
  const through = w.unsummarised[w.unsummarised.length - 1].seq;
  const w2 = contextWindow(all, through, now);
  assert.equal(w2.unsummarised.length, 0);
  assert.equal(w2.messages.length, w.messages.length);
});

test("transcript: 300 turns stay within the budget", () => {
  seq = 0;
  const all: Turn[] = [];
  for (let i = 0; i < 150; i++) all.push(typed("x".repeat(500)), reply("y".repeat(500)));
  const w = contextWindow(all, 0, now);
  const chars = JSON.stringify(w.messages).length;
  assert.ok(chars / 4 <= 20_000 * 1.05, `window was ${chars / 4} tokens`);
});

test("transcript: reply state tells retry from done", () => {
  seq = 0;
  assert.equal(replyState([typed("hi")], now), "failed");
  seq = 0;
  assert.equal(replyState([typed("hi"), reply("ok")], now), "done");
  seq = 0;
  assert.equal(replyState([typed("hi"), reply("x", { status: "failed" })], now), "failed");
  seq = 0;
  assert.equal(replyState([typed("hi"), reply("x", { status: "streaming", createdAt: ago(3) })], now), "inflight");
  seq = 0;
  assert.equal(replyState([typed("hi"), toolUse("t"), toolResult("t")], now), "failed");
});

test("resume: open session under 12 hours resumes; older does not", () => {
  assert.ok(canResume({ endedAt: null, lastActivity: ago(3600) }, now));
  assert.ok(!canResume({ endedAt: null, lastActivity: ago(13 * 3600) }, now));
  assert.ok(!canResume({ endedAt: ago(10), lastActivity: ago(60) }, now));
});

test("checkpoint: writes the handover and leaves endedAt empty; ending sets it", () => {
  assert.deepEqual(sessionPatch("notes", false), { summary: "notes" });
  assert.ok(sessionPatch("notes", true, now).endedAt === now);
});
