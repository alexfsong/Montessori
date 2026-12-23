// Database wiring for the web app's sessions (D32): the pieces tutor.ts and the routes share.
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { SKILL } from "@/generated/skill";
import { logCall } from "./cost";
import * as svc from "./service";
import { addTurn, claimToolRun, finishTurn, findToolRun, releaseToolRun, lastActivity, loadTurns, saveToolRun, setContextSummary } from "./turn-store";
import { canResume, isTyped, effectiveStatus, replyState, type Turn } from "./transcript";
import { tutorPrompt, type Ctx, type Notes, type Sink, type TutorService, type TutorStore } from "./tutor";

const { sessions, subjects, turns } = schema;
type Session = typeof sessions.$inferSelect;

export const OPEN_ID = "open";
export const OPEN_TEXT = "(The learner has just opened the session.)";

export const forUser = (userId: string): TutorStore => ({
  load: loadTurns,
  add: (sessionId, t) => addTurn(userId, sessionId, t),
  finish: finishTurn,
  toolRun: findToolRun,
  claimToolRun,
  saveToolRun,
  releaseToolRun,
});

export const dbService = (userId: string): TutorService => ({
  createTopic: (sessionId, a) => svc.createTopicInSession(userId, sessionId, a) as Promise<Record<string, unknown>>,
  recordCheck: (a) => svc.recordCheck(userId, a as unknown as svc.CheckArgs) as Promise<Record<string, unknown>>,
  endSession: (a) => svc.endSession(userId, a) as Promise<Record<string, unknown>>,
});

export function buildCtx(userId: string, s: Session): Ctx {
  const agenda = s.agenda as { start?: Record<string, unknown>; intake?: boolean };
  const start = s.subjectId ? agenda.start ?? {} : null;
  return {
    sessionId: s.id,
    system: tutorPrompt(SKILL, start, s.contextSummary),
    summary: s.contextSummary,
    summarisedThrough: s.summarisedThrough,
    intake: !!agenda.intake,
    log: (role, reply) => logCall(userId, s.id, role, reply.model, reply.usage),
  };
}

export const dbSink = (sessionId: string): Sink => ({
  async checkpoint(n: Notes) {
    await svc.checkpointSession({ session_id: sessionId, handover_notes: n.handover_notes, skill_notes: n.skill_notes, focus: n.focus });
  },
  setSummary: (summary, through) => setContextSummary(sessionId, summary, through),
});

/** Ends an app session using its latest checkpoint; no model call. */
export async function endFromCheckpoint(sessionId: string) {
  await db.update(sessions).set({ endedAt: new Date() }).where(and(eq(sessions.id, sessionId), isNull(sessions.endedAt)));
}

/** Continue a topic: resume an open app session under 12 hours old, else end it from its checkpoint and start a new one. */
export async function openAppSession(userId: string, slug: string): Promise<{ sessionId: string; resumed: boolean } | { error: string }> {
  const [subject] = await db.select().from(subjects).where(and(eq(subjects.userId, userId), eq(subjects.slug, slug)));
  if (!subject) return { error: "No such topic." };
  // One Continue at a time per topic: a double tap or a second device waits, then resumes the session the first one opened.
  return db.transaction(async (tx) => {
    await tx.execute(sql`set local lock_timeout = '10s'`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${subject.id}, 0))`);
    return resumeOrStart(userId, slug, subject.id);
  });
}

async function resumeOrStart(userId: string, slug: string, subjectId: string): Promise<{ sessionId: string; resumed: boolean } | { error: string }> {
  const open = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.subjectId, subjectId), eq(sessions.via, "app"), isNull(sessions.endedAt)))
    .orderBy(desc(sessions.startedAt));
  const now = new Date();
  for (const s of open) {
    if (canResume({ endedAt: s.endedAt, lastActivity: await lastActivity(s.id, s.startedAt) }, now)) return { sessionId: s.id, resumed: true };
    await endFromCheckpoint(s.id);
  }
  const start = await svc.startSession(userId, slug, "app");
  if ("error" in start) return { error: String(start.error) };
  const [row] = await db.select().from(sessions).where(eq(sessions.id, start.session_id));
  await db.update(sessions).set({ agenda: { ...(row.agenda as object), start } }).where(eq(sessions.id, row.id));
  await addTurn(userId, row.id, { role: "user", content: [{ type: "text", text: OPEN_TEXT }], clientId: OPEN_ID });
  return { sessionId: row.id, resumed: false };
}

/** New topic: a session with no topic yet, opened by what the learner typed. The tutor creates the topic when it knows enough. */
export async function openNewTopic(userId: string, message: string): Promise<{ sessionId: string }> {
  return db.transaction(async (tx) => {
    const [s] = await tx.insert(sessions).values({ userId, subjectId: null, via: "app", agenda: { intake: true } }).returning();
    await tx.insert(turns).values({ userId, sessionId: s.id, seq: 1, role: "user", content: [{ type: "text", text: message }], clientId: "new-topic" });
    return { sessionId: s.id };
  });
}

/** New topics the learner started describing and hasn't finished: they'd be lost if the page closed. */
export async function unfinishedTopics(userId: string): Promise<{ sessionId: string; text: string }[]> {
  const rows = await db
    .select({ sessionId: sessions.id, content: turns.content })
    .from(sessions)
    .innerJoin(turns, and(eq(turns.sessionId, sessions.id), eq(turns.seq, 1)))
    .where(and(eq(sessions.userId, userId), isNull(sessions.subjectId), isNull(sessions.endedAt)))
    .orderBy(desc(sessions.startedAt))
    .limit(5);
  return rows.map((r) => ({ sessionId: r.sessionId, text: String((r.content[0] as { text?: unknown }).text ?? "") }));
}

export interface Shown { seq: number; role: "user" | "assistant"; text: string; failed: boolean }

/** What the page shows: typed messages and the tutor's words, not tool traffic or the opening marker. */
export function shownTurns(list: Turn[], now = new Date()): { shown: Shown[]; state: ReturnType<typeof replyState> } {
  const shown: Shown[] = [];
  for (const t of list) {
    if (t.clientId === OPEN_ID) continue;
    const text = t.content.filter((b) => b.type === "text").map((b) => String(b.text)).join("\n");
    if (t.role === "user" && !isTyped(t)) continue;
    const failed = effectiveStatus(t, now) === "failed";
    if (t.role === "assistant" && !text && !failed) continue;
    if (t.role === "assistant" && failed) continue; // the page shows Retry instead
    shown.push({ seq: t.seq, role: t.role, text, failed: false });
  }
  return { shown, state: replyState(list, now) };
}
