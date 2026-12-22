// The saved conversation, as pure rules (D32). The database sits behind a store; these functions only decide.

export type Block = { type: string; [k: string]: unknown };
export interface Turn {
  seq: number;
  role: "user" | "assistant";
  content: Block[];
  status: "complete" | "streaming" | "failed";
  clientId: string | null;
  createdAt: Date;
}

export const REPLY_LIMIT_MS = (300 + 30) * 1000; // route maxDuration + 30 s
export const CONTEXT_BUDGET_TOKENS = 20_000;
export const RESUME_HOURS = 12;
export const MAX_TOOL_ROUNDS = 4;

/** A reply still marked streaming after the function could have run counts as failed. */
export function effectiveStatus(t: Turn, now: Date, limitMs = REPLY_LIMIT_MS): Turn["status"] {
  if (t.status === "streaming" && now.getTime() - t.createdAt.getTime() > limitMs) return "failed";
  return t.status;
}

/** A typed message, as opposed to a tool_result the server sent back. */
export const isTyped = (t: Turn) => t.role === "user" && t.content.some((b) => b.type === "text");

export const estimateTokens = (blocks: Block[]) => Math.ceil(JSON.stringify(blocks).length / 4);

/** Only complete turns go to the model, and a tool_use without its tool_result is left off the end. */
export function usable(turns: Turn[], now: Date): Turn[] {
  const ok = turns.filter((t) => effectiveStatus(t, now) === "complete").sort((a, b) => a.seq - b.seq);
  // A failed reply may sit between a tool_use and its result; drop any tool_use not answered right after it.
  const out: Turn[] = [];
  for (let i = 0; i < ok.length; i++) {
    const t = ok[i];
    if (t.role === "assistant" && t.content.some((b) => b.type === "tool_use")) {
      const next = ok[i + 1];
      const ids = t.content.filter((b) => b.type === "tool_use").map((b) => b.id);
      const answered = next?.role === "user" && ids.every((id) => next.content.some((b) => b.type === "tool_result" && b.tool_use_id === id));
      if (!answered) {
        // Drop it, and any tool_results that follow with no tool_use before them.
        continue;
      }
    }
    if (t.role === "user" && !isTyped(t) && out[out.length - 1]?.role !== "assistant") continue; // orphan tool_result
    out.push(t);
  }
  return out;
}

export interface Window {
  messages: { role: "user" | "assistant"; content: Block[] }[];
  /** Turns before this seq are covered by the summary or left out of the window. */
  startSeq: number;
  /** Older, complete turns the budget pushed out and the summary doesn't yet cover. */
  unsummarised: Turn[];
}

/**
 * What goes to the model: recent turns up to the budget, cut on a typed user message.
 * Turns with seq <= summarisedThrough are covered by the summary and never sent.
 * The stored list is never changed.
 */
export function contextWindow(turns: Turn[], summarisedThrough: number, now: Date, budget = CONTEXT_BUDGET_TOKENS): Window {
  const live = usable(turns, now).filter((t) => t.seq > summarisedThrough);
  // Walk back from the newest turn, keeping whole user-turn groups while they fit.
  const starts = live.map((t, i) => (isTyped(t) ? i : -1)).filter((i) => i >= 0);
  let from = live.length ? starts[0] ?? 0 : 0;
  let used = 0;
  let chosen = live.length;
  for (let g = starts.length - 1; g >= 0; g--) {
    const lo = starts[g];
    const cost = live.slice(lo, chosen).reduce((n, t) => n + estimateTokens(t.content), 0);
    if (used + cost > budget && chosen < live.length) break; // always keep the newest group
    used += cost;
    chosen = lo;
  }
  from = Math.min(chosen, live.length ? live.length - 1 : 0);
  if (live.length && from > 0 && !isTyped(live[from])) from = starts.find((i) => i > from) ?? from;
  const kept = live.slice(from);
  return {
    messages: kept.map((t) => ({ role: t.role, content: t.content })),
    startSeq: kept[0]?.seq ?? summarisedThrough + 1,
    unsummarised: live.slice(0, from),
  };
}

/** Fold older turns into the summary once they are more than a fifth of the budget. */
export const needsFold = (w: Window, budget = CONTEXT_BUDGET_TOKENS) =>
  w.unsummarised.reduce((n, t) => n + estimateTokens(t.content), 0) > budget / 5;

/** Plain text of turns, for the summariser. */
export function plainText(turns: Turn[]): string {
  return turns
    .map((t) => {
      const text = t.content
        .map((b) => (b.type === "text" ? String(b.text) : b.type === "tool_use" ? b.name === "create_topic" ? `[created the topic]` : `[recorded a check]` : ""))
        .filter(Boolean)
        .join(" ");
      return text ? `${t.role === "user" ? "Learner" : "Tutor"}: ${text}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

/** The user turn a retry answers, and whether it already has a complete final reply. */
export function lastTyped(turns: Turn[]): Turn | undefined {
  return [...turns].sort((a, b) => b.seq - a.seq).find(isTyped);
}

export function replyState(turns: Turn[], now: Date): "none" | "inflight" | "done" | "failed" {
  const typed = lastTyped(turns);
  if (!typed) return "none";
  const after = turns.filter((t) => t.seq > typed.seq && t.role === "assistant").sort((a, b) => a.seq - b.seq);
  const last = after[after.length - 1];
  if (!last) return "failed"; // typed message saved, no reply started
  const st = effectiveStatus(last, now);
  if (st === "streaming") return "inflight";
  if (st === "failed") return "failed";
  return last.content.some((b) => b.type === "tool_use") ? "failed" : "done";
}

/** Open and recent enough to carry on, from any device. */
export function canResume(s: { endedAt: Date | null; lastActivity: Date }, now: Date, hours = RESUME_HOURS) {
  return !s.endedAt && now.getTime() - s.lastActivity.getTime() < hours * 3_600_000;
}

/** What a session row gets when notes are saved: a checkpoint leaves it open, ending closes it. */
export const sessionPatch = (notes: string, end: boolean, now = new Date()) =>
  end ? { summary: notes, endedAt: now } : { summary: notes };

/** Streaming assistant rows still inside the limit: a reply is being written. */
export const inflight = (turns: Turn[], now: Date) =>
  turns.some((t) => t.role === "assistant" && effectiveStatus(t, now) === "streaming");

/** Streaming rows past the limit: to be marked failed so a new reply can start. */
export const stale = (turns: Turn[], now: Date) =>
  turns.filter((t) => t.status === "streaming" && effectiveStatus(t, now) === "failed");
