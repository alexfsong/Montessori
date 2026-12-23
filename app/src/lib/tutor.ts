// The tutor in the web app (D32): one model plays guide and observer, as the chat does, and reports each
// graded answer through the same functions the MCP tools use. The model client and store are injected.
import { createHash } from "node:crypto";
import { parseTopic, type TopicInput } from "./topic-input";
import { inflight, stale, MAX_TOOL_ROUNDS, contextWindow, lastTyped, needsFold, plainText, replyState, type Block, type Turn, type Window } from "./transcript";

export const MODEL = "claude-opus-5-5";

export interface ModelReply {
  content: Block[];
  stop_reason: string | null;
  model: string;
  usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
}
export interface ModelRequest {
  role: "guide" | "summariser";
  system: { text: string; cache?: boolean }[];
  messages: { role: "user" | "assistant"; content: Block[] }[];
  tools?: boolean; // offer record_check and end_session
  intake?: boolean; // and create_topic: this session started without a topic
  noTools?: boolean; // tools stay defined but may not be called
  maxTokens: number;
}
export interface ModelClient { create(req: ModelRequest): Promise<ModelReply> }

export interface TutorStore {
  load(sessionId: string): Promise<Turn[]>;
  add(sessionId: string, t: { role: Turn["role"]; content: Block[]; status?: Turn["status"]; clientId?: string | null }): Promise<Turn | null>;
  finish(sessionId: string, seq: number, content: Block[], status: Turn["status"]): Promise<void>;
  toolRun(sessionId: string, key: string): Promise<Record<string, unknown> | null>;
  /** Takes the key before the tool runs; false if it is already taken. */
  claimToolRun(sessionId: string, key: string): Promise<boolean>;
  saveToolRun(sessionId: string, key: string, result: Record<string, unknown>): Promise<void>;
  releaseToolRun(sessionId: string, key: string): Promise<void>;
}
export interface TutorService {
  /** Creates the topic this session was opened for, and starts it. Repeating it must be harmless. */
  createTopic(sessionId: string, a: TopicInput): Promise<Record<string, unknown>>;
  recordCheck(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  endSession(a: { session_id: string; handover_notes: string; skill_notes?: Record<string, string>; focus?: string | null }): Promise<Record<string, unknown>>;
}
export interface Ctx {
  sessionId: string;
  system: { text: string; cache?: boolean }[];
  summary: string;
  summarisedThrough: number;
  intake?: boolean;
  log(role: string, reply: ModelReply): Promise<void>;
  now?: () => Date;
}

/** The skill file's body, without its front matter. */
export const skillBody = (file: string) => file.replace(/^---[\s\S]*?\n---\n/, "").trim();

const APP_NOTES = `You are running inside the Montessori web app, not the chat connector. The session is already started: the start_session result is given below, so never call start_session, my_topics, create_topic or forget_topic. You have two tools, record_check and end_session; the server fills in session_id. If the learner wants a new topic, tell them to go back to their topics and press New topic. Stay in the conversation: the learner never sees the tools.`;

const INTAKE_NOTES = `You are running inside the Montessori web app, not the chat connector. The learner pressed New topic, and their first message says what they want to learn, so they do want to be taught: skip the intent question and follow "Starting a new topic". There is no topic yet, and no start_session: create_topic also starts the session, and its result gives the skills and the directive to follow next. Don't call record_check before that.

One step is added here: after the diagnostic and before create_topic, agree the scope with the learner. In a few plain lines, say what you'd cover and what you'd leave for later, then ask one question: narrower, wider, or good to go? Change it as often as they ask, keeping what they want to be able to do in view. Call create_topic only once they agree or tell you to just start; what they cut goes in later. If widening adds something the diagnostic didn't touch, ask one question about it or place it at 0. Once it's created the scope is settled, so don't ask about it again: show the map and go to the first question.

You also have record_check and end_session; the server fills in session_id. They come back with the Continue button, not by saying "continue <topic>". Stay in the conversation: the learner never sees the tools.`;

/** `start` is null while the learner is still working out a new topic. */
export function tutorPrompt(skillFile: string, start: Record<string, unknown> | null, summary: string): { text: string; cache?: boolean }[] {
  const out: { text: string; cache?: boolean }[] = !start ? [{ text: `${skillBody(skillFile)}\n\n${INTAKE_NOTES}`, cache: true }] : [
    { text: `${skillBody(skillFile)}\n\n${APP_NOTES}`, cache: true },
    { text: `start_session result (at the start of this session):\n${JSON.stringify(start, null, 1)}\n\nFollow its directive now:\n${String(start.directive ?? "")}`, cache: true },
  ];
  if (summary) out.push({ text: `Earlier in this session (summary of turns no longer shown):\n${summary}` });
  return out;
}

const text = (t: string): Block => ({ type: "text", text: t });

/** One tool call from the model. A graded answer is recorded once per typed message, however often the reply is retried. */
async function runTool(use: Block, ctx: Ctx, store: TutorStore, svc: TutorService, typedSeq: number): Promise<Block> {
  const input = (use.input ?? {}) as Record<string, unknown>;
  const done = (result: Record<string, unknown>): Block => ({ type: "tool_result", tool_use_id: use.id, content: JSON.stringify(result) });
  const h = (v: unknown) => createHash("sha256").update(String(v ?? "")).digest("hex").slice(0, 12);
  if (use.name === "create_topic" && ctx.intake) {
    const t = parseTopic(input);
    return done("error" in t ? t : await svc.createTopic(ctx.sessionId, t.topic));
  }
  let key: string;
  if (use.name === "record_check") key = `${typedSeq}:check:${String(input.skill)}:${String(input.probes_level)}:${h(input.question)}:${h(input.answer)}`;
  else if (use.name === "end_session") key = `${typedSeq}:end`;
  else return done({ error: `Unknown tool ${String(use.name)}.` });

  // The key is taken before the tool runs, so a crash in between can lose a check but never records one twice.
  const already = { recorded: true, directive: "That answer was already recorded. Carry on with the focus skill." };
  const seen = await store.toolRun(ctx.sessionId, key);
  if (seen) return done(seen.pending ? already : seen);
  if (!(await store.claimToolRun(ctx.sessionId, key))) return done(already);
  const result =
    use.name === "record_check"
      ? await svc.recordCheck({ ...input, session_id: ctx.sessionId })
      : await svc.endSession({ ...(input as { handover_notes: string }), session_id: ctx.sessionId });
  if ("error" in result) await store.releaseToolRun(ctx.sessionId, key);
  else await store.saveToolRun(ctx.sessionId, key, result);
  return done(result);
}

export interface RunResult { ok: boolean; checks: number; error?: string }

/** Generates the reply to the last typed message: model calls and tool rounds, each saved as it happens. */
export async function runReply(ctx: Ctx, store: TutorStore, svc: TutorService, client: ModelClient): Promise<RunResult> {
  const now = ctx.now ?? (() => new Date());
  let checks = 0;
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const turns = await store.load(ctx.sessionId);
    const typed = lastTyped(turns);
    if (!typed) return { ok: false, checks, error: "No message to answer." };
    for (const t of stale(turns, now())) await store.finish(ctx.sessionId, t.seq, t.content, "failed");
    if (inflight(turns, now())) return { ok: false, checks, error: "A reply is already being written." };
    const w = contextWindow(turns, ctx.summarisedThrough, now());
    const row = await store.add(ctx.sessionId, { role: "assistant", content: [], status: "streaming" });
    if (!row) return { ok: false, checks, error: "Another reply is in progress." };
    let reply: ModelReply;
    try {
      reply = await client.create({
        role: "guide",
        system: ctx.system,
        messages: w.messages,
        tools: true,
        intake: ctx.intake,
        noTools: round === MAX_TOOL_ROUNDS, // the cap: one last call that may only speak
        maxTokens: 16000, // thinking counts toward this, so leave room or a long think cuts the reply off
      });
    } catch (e) {
      await store.finish(ctx.sessionId, row.seq, [], "failed");
      return { ok: false, checks, error: e instanceof Error ? e.message : "The model call failed." };
    }
    await ctx.log("guide", reply);
    const blocks = reply.content.filter((b) => b.type === "text" || b.type === "tool_use");
    const uses = blocks.filter((b) => b.type === "tool_use");
    if (reply.stop_reason === "max_tokens" || (!uses.length && !blocks.length)) {
      await store.finish(ctx.sessionId, row.seq, blocks, "failed"); // cut off or empty: Retry
      return { ok: false, checks, error: "The reply was cut off." };
    }
    await store.finish(ctx.sessionId, row.seq, blocks, "complete");
    if (!uses.length) return { ok: true, checks };
    const results: Block[] = [];
    for (const u of uses) {
      const r = await runTool(u, ctx, store, svc, typed.seq);
      if (u.name === "record_check" && !("error" in (JSON.parse(String(r.content)) as object)) && !String(r.content).includes("already recorded")) checks++;
      results.push(r);
    }
    if (!(await store.add(ctx.sessionId, { role: "user", content: results })))
      return { ok: false, checks, error: "Could not save the tool result." };
  }
  return { ok: false, checks, error: "Too many tool rounds." };
}

/**
 * The learner's message, saved before anything else. The same clientId again is the same message:
 * if it already has a complete reply, nothing runs; if the reply failed, the reply is generated again.
 */
export async function receive(
  ctx: Ctx,
  store: TutorStore,
  svc: TutorService,
  client: ModelClient,
  clientId: string,
  message: string,
): Promise<RunResult & { duplicate?: boolean }> {
  const turns = await store.load(ctx.sessionId);
  const existing = turns.find((t) => t.clientId === clientId);
  if (!existing) {
    const added = await store.add(ctx.sessionId, { role: "user", content: [text(message)], clientId });
    if (!added) return { ok: false, checks: 0, error: "Could not save the message." };
  }
  return answerLast(ctx, store, svc, client).then((r) => ({ ...r, duplicate: !!existing }));
}

/** Answers the last typed message unless it already has a complete reply or one is in flight. */
export async function answerLast(ctx: Ctx, store: TutorStore, svc: TutorService, client: ModelClient): Promise<RunResult> {
  const state = replyState(await store.load(ctx.sessionId), (ctx.now ?? (() => new Date()))());
  if (state === "done") return { ok: true, checks: 0 };
  if (state === "inflight") return { ok: false, checks: 0, error: "A reply is already being written." };
  return runReply(ctx, store, svc, client);
}

// ---------- keeping the notes, and the summary, current ----------

const SUMMARY_SYSTEM = `You keep a tutoring session's notes. You will be given the earlier summary (may be empty), the older turns being folded in, and the recent turns. Reply with only JSON:
{"context_summary": "...", "handover_notes": "...", "skill_notes": {"s1": "..."}, "focus": "s2" or null}
context_summary: what happened in the older turns that the tutor still needs (what was taught, what the learner got right and wrong, any promise made), under 1200 characters. If no older turns are given, repeat the earlier summary.
handover_notes: for the next session: what is covered, where to pick up, what to watch for, under 800 characters.
skill_notes: one or two plain lines per skill key that has something worth noting; may be {}.
focus: the skill key to pick up next, or null.`;

export interface Notes { context_summary: string; handover_notes: string; skill_notes: Record<string, string>; focus: string | null }

export function parseNotes(raw: string): Notes | null {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]);
    if (typeof o.handover_notes !== "string" || typeof o.context_summary !== "string") return null;
    const sn: Record<string, string> = {};
    for (const [k, v] of Object.entries(o.skill_notes ?? {})) if (typeof v === "string") sn[k] = v;
    return { context_summary: o.context_summary, handover_notes: o.handover_notes.slice(0, 1200), skill_notes: sn, focus: typeof o.focus === "string" ? o.focus : null };
  } catch {
    return null;
  }
}

export interface Sink {
  checkpoint(n: Notes): Promise<void>;
  setSummary(summary: string, through: number): Promise<void>;
}

/** Whether this turn is worth a summariser call: a graded answer, a fold, or every 10th typed message. */
export function summaryDue(newChecks: number, w: Window, typedCount: number): boolean {
  return newChecks > 0 || needsFold(w) || (typedCount > 0 && typedCount % 10 === 0);
}

/** One low-effort call: folds older turns into the summary and checkpoints the handover notes. Never throws. */
export async function summarise(ctx: Ctx, store: TutorStore, client: ModelClient, sink: Sink): Promise<boolean> {
  try {
    const turns = await store.load(ctx.sessionId);
    const w = contextWindow(turns, ctx.summarisedThrough, (ctx.now ?? (() => new Date()))());
    const prompt = [
      `Earlier summary:\n${ctx.summary || "(none)"}`,
      `Older turns being folded in:\n${plainText(w.unsummarised) || "(none)"}`,
      `Recent turns:\n${plainText(turns.filter((t) => t.seq >= w.startSeq && t.status === "complete"))}`,
    ].join("\n\n");
    const reply = await client.create({
      role: "summariser",
      system: [{ text: SUMMARY_SYSTEM }],
      messages: [{ role: "user", content: [text(prompt)] }],
      maxTokens: 8000,
    });
    await ctx.log("summariser", reply);
    const notes = parseNotes(reply.content.filter((b) => b.type === "text").map((b) => String(b.text)).join(""));
    if (!notes) return false;
    await sink.checkpoint(notes);
    if (w.unsummarised.length) await sink.setSummary(notes.context_summary, w.unsummarised[w.unsummarised.length - 1].seq);
    return true;
  } catch {
    return false;
  }
}
