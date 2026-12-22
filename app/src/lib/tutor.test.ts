import assert from "node:assert/strict";
import { test } from "node:test";
import { receive, skillBody, summarise, tutorPrompt, type Ctx, type ModelClient, type ModelReply, type ModelRequest, type TutorService, type TutorStore } from "./tutor";
import type { Block, Turn } from "./transcript";

function memStore(): TutorStore & { turns: Turn[]; runs: Map<string, Record<string, unknown>> } {
  const turns: Turn[] = [];
  const runs = new Map<string, Record<string, unknown>>();
  return {
    turns,
    runs,
    async load() { return turns.map((t) => ({ ...t })); },
    async add(_s, t) {
      if (t.clientId && turns.some((x) => x.clientId === t.clientId)) return null;
      const row: Turn = { seq: turns.length + 1, role: t.role, content: t.content, status: t.status ?? "complete", clientId: t.clientId ?? null, createdAt: new Date() };
      turns.push(row);
      return row;
    },
    async finish(_s, seq, content, status) { const r = turns.find((x) => x.seq === seq)!; r.content = content; r.status = status; },
    async toolRun(_s, key) { return runs.get(key) ?? null; },
    async claimToolRun(_s, key) { if (runs.has(key)) return false; runs.set(key, { pending: true }); return true; },
    async saveToolRun(_s, key, result) { runs.set(key, result); },
    async releaseToolRun(_s, key) { runs.delete(key); },
  };
}
const usage = { input_tokens: 10, output_tokens: 5 };
const say = (t: string): ModelReply => ({ content: [{ type: "text", text: t }], stop_reason: "end_turn", model: "m", usage });
const check = (id: string, extra = {}): ModelReply => ({
  content: [{ type: "tool_use", id, name: "record_check", input: { skill: "s1", probes_level: 2, verdict: "right", ...extra } }],
  stop_reason: "tool_use", model: "m", usage,
});
function script(replies: (ModelReply | Error)[]): ModelClient & { calls: ModelRequest[] } {
  const calls: ModelRequest[] = [];
  return { calls, async create(req) { calls.push(req); const r = replies[Math.min(calls.length - 1, replies.length - 1)]; if (r instanceof Error) throw r; return r; } };
}
function setup() {
  const store = memStore();
  const recorded: Record<string, unknown>[] = [];
  const logged: string[] = [];
  const created: { sessionId: string; title: string }[] = [];
  const svc: TutorService = {
    async createTopic(sessionId, a) { created.push({ sessionId, title: a.title }); return { created: a.title, directive: "Go straight to a question." }; },
    async recordCheck(a) { recorded.push(a); return { recorded: true, level: 2, directive: "Carry on." }; },
    async endSession() { return { saved: true }; },
  };
  const ctx: Ctx = { sessionId: "sess", system: [{ text: "sys" }], summary: "", summarisedThrough: 0, log: async (role) => { logged.push(role); } };
  return { store, svc, ctx, recorded, logged, created };
}

test("tutor: prompt contains the skill text, the start payload and the directive", () => {
  const file = "---\nname: x\n---\n# Tutor\nAsk ONE question at a time.";
  assert.equal(skillBody(file), "# Tutor\nAsk ONE question at a time.");
  const p = tutorPrompt(file, { topic: "Kubernetes", directive: "Open with a review of s2." }, "");
  const all = p.map((x) => x.text).join("\n");
  assert.match(all, /Ask ONE question at a time/);
  assert.match(all, /Kubernetes/);
  assert.match(all, /Open with a review of s2/);
  assert.ok(p[0].cache);
});

test("new topic: the prompt has the skill, says there is no topic yet, and drops the start payload", () => {
  const all = tutorPrompt("---\nname: x\n---\n# Tutor\nAsk ONE question at a time.", null, "").map((x) => x.text).join("\n");
  assert.match(all, /Ask ONE question at a time/);
  assert.match(all, /There is no topic yet/);
  assert.match(all, /before create_topic, agree the scope/);
  assert.doesNotMatch(all, /start_session result/);
});

const make = (input: Record<string, unknown>): ModelReply => ({ content: [{ type: "tool_use", id: "c1", name: "create_topic", input }], stop_reason: "tool_use", model: "m", usage });

test("new topic: create_topic goes to the server with this session, and its directive goes back to the model", async () => {
  const { store, svc, ctx, created } = setup();
  const client = script([make({ title: "Sourdough", skills: [{ key: "s1", name: "Starter" }] }), say("First question?")]);
  assert.ok((await receive({ ...ctx, intake: true }, store, svc, client, "m1", "I know a bit")).ok);
  assert.deepEqual(created, [{ sessionId: "sess", title: "Sourdough" }]);
  assert.ok(client.calls[0].intake);
  assert.match(String(client.calls[1].messages.at(-1)!.content[0].content), /Go straight to a question/);
});

test("new topic: a badly formed topic isn't created, and the model is told what to fix", async () => {
  for (const [input, want] of [
    [{ title: "X", skills: [] }, /skills/],
    [{ title: " ", skills: [{ key: "s1", name: "a" }] }, /title is empty/],
    [{ title: "X", skills: [{ key: "s1", name: "a" }, { key: "s1", name: "b" }] }, /its own key/],
  ] as const) {
    const { store, svc, ctx, created } = setup();
    const client = script([make(input), say("Hm.")]);
    await receive({ ...ctx, intake: true }, store, svc, client, "m1", "hi");
    assert.equal(created.length, 0);
    assert.match(String(client.calls[1].messages.at(-1)!.content[0].content), want);
  }
});

test("new topic: a normal session can't create topics", async () => {
  const { store, svc, ctx, created } = setup();
  const client = script([make({ title: "X", skills: [{ key: "s1", name: "a" }] }), say("Okay.")]);
  await receive(ctx, store, svc, client, "m1", "hi");
  assert.equal(created.length, 0);
  assert.ok(!client.calls[0].intake);
});

test("tutor: record_check goes through recordCheck and the directive goes back to the model", async () => {
  const { store, svc, ctx, recorded, logged } = setup();
  const client = script([check("t1"), say("Next question?")]);
  const r = await receive(ctx, store, svc, client, "m1", "my answer");
  assert.ok(r.ok);
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].session_id, "sess"); // the server's id, not the model's
  const second = client.calls[1].messages;
  const last = second[second.length - 1].content[0];
  assert.equal(last.type, "tool_result");
  assert.match(String(last.content), /Carry on\./);
  assert.deepEqual(logged, ["guide", "guide"]);
  assert.equal(store.turns[0].content[0].text, "my answer"); // saved before the model ran
});

test("tutor: stops after 4 tool rounds", async () => {
  const { store, svc, ctx, recorded } = setup();
  let n = 0;
  const client: ModelClient & { calls: ModelRequest[] } = {
    calls: [],
    async create(req) { this.calls.push(req); return req.noTools ? say("Okay.") : check(`t${++n}`, { probes_level: n }); },
  };
  const r = await receive(ctx, store, svc, client, "m1", "hi");
  assert.ok(r.ok);
  assert.equal(client.calls.length, 5);
  assert.equal(recorded.length, 4);
});

test("tutor: retry after a cut-off reply records the check once", async () => {
  const { store, svc, ctx, recorded } = setup();
  const client = script([check("t1"), new Error("overloaded"), check("t2"), say("Fine.")]);
  const first = await receive(ctx, store, svc, client, "m1", "answer");
  assert.ok(!first.ok);
  assert.equal(recorded.length, 1);
  assert.ok(store.turns.some((t) => t.status === "failed"));
  const again = await receive(ctx, store, svc, client, "m1", "answer"); // Retry: same client id
  assert.ok(again.ok && again.duplicate);
  assert.equal(recorded.length, 1); // the same answer was not recorded twice
  assert.equal(store.turns.filter((t) => t.role === "user" && t.content[0].type === "text").length, 1);
});

test("tutor: a repeated request with the same client_id does not call the model twice for one reply", async () => {
  const { store, svc, ctx } = setup();
  const client = script([say("Question?")]);
  await receive(ctx, store, svc, client, "m1", "hi");
  const again = await receive(ctx, store, svc, client, "m1", "hi");
  assert.ok(again.ok);
  assert.equal(client.calls.length, 1);
});

test("tutor: a cut-off reply (max_tokens) is kept as failed and can be retried", async () => {
  const { store, svc, ctx } = setup();
  const cut: ModelReply = { ...say("half a sent"), stop_reason: "max_tokens" };
  const client = script([cut, say("Whole reply.")]);
  assert.ok(!(await receive(ctx, store, svc, client, "m1", "hi")).ok);
  assert.ok((await receive(ctx, store, svc, client, "m1", "hi")).ok);
  assert.equal(store.turns.filter((t) => t.status === "failed").length, 1);
  assert.ok(!client.calls[1].messages.some((m) => m.content.some((b: Block) => b.text === "half a sent")));
});

test("tutor: an in-flight reply is not started a second time", async () => {
  const s2 = setup();
  await s2.store.add("sess", { role: "user", content: [{ type: "text", text: "hi" }], clientId: "m1" });
  await s2.store.add("sess", { role: "assistant", content: [], status: "streaming" });
  const c2 = script([say("x")]);
  const out = await receive(s2.ctx, s2.store, s2.svc, c2, "m1", "hi");
  assert.ok(!out.ok);
  assert.equal(c2.calls.length, 0);
});

test("tutor: every model call is logged, summaries included", async () => {
  const { store, ctx, logged } = setup();
  await store.add("sess", { role: "user", content: [{ type: "text", text: "hi" }], clientId: "m1" });
  const notes = JSON.stringify({ context_summary: "s", handover_notes: "Covered pods.", skill_notes: { s1: "ok" }, focus: "s2" });
  const got: unknown[] = [];
  const ok = await summarise(ctx, store, script([say(notes)]), { async checkpoint(n) { got.push(n.handover_notes); }, async setSummary() {} });
  assert.ok(ok);
  assert.deepEqual(got, ["Covered pods."]);
  assert.deepEqual(logged, ["summariser"]);
  const bad = await summarise(ctx, store, script([say("not json")]), { async checkpoint() { throw new Error("no"); }, async setSummary() {} });
  assert.ok(!bad);
});

test("tutor: a reply already streaming blocks a second message's reply", async () => {
  const { store, svc, ctx } = setup();
  await store.add("sess", { role: "user", content: [{ type: "text", text: "one" }], clientId: "m1" });
  await store.add("sess", { role: "assistant", content: [], status: "streaming" });
  const client = script([say("x")]);
  const r = await receive(ctx, store, svc, client, "m2", "two"); // second tab, new client id
  assert.ok(!r.ok);
  assert.equal(client.calls.length, 0);
});

test("tutor: a crash between recordCheck and saving the run does not record the check again on retry", async () => {
  const { store, svc, ctx, recorded } = setup();
  const crashing: TutorStore = { ...store, async saveToolRun() { throw new Error("function timed out"); } };
  await receive(ctx, crashing, svc, script([check("t1"), say("ok")]), "m1", "answer").catch(() => {});
  assert.equal(recorded.length, 1);
  assert.ok(!(await receive(ctx, store, svc, script([check("t2"), say("fine")]), "m1", "answer")).error);
  assert.equal(recorded.length, 1);
});

test("tutor: two different questions on one skill in one message are both recorded", async () => {
  const { store, svc, ctx, recorded } = setup();
  const two: ModelReply = {
    content: [
      { type: "tool_use", id: "a", name: "record_check", input: { skill: "s1", probes_level: 2, question: "Q1", answer: "A1" } },
      { type: "tool_use", id: "b", name: "record_check", input: { skill: "s1", probes_level: 2, question: "Q2", answer: "A2" } },
    ],
    stop_reason: "tool_use", model: "m", usage,
  };
  const r = await receive(ctx, store, svc, script([two, say("ok")]), "m1", "A1 and A2");
  assert.ok(r.ok);
  assert.equal(recorded.length, 2);
  assert.equal(r.checks, 2);
});
