// The turns table behind the transcript rules (D32).
import { and, desc, eq, max } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Block, Turn } from "./transcript";

const { turns, toolRuns, sessions } = schema;

const toTurn = (r: typeof turns.$inferSelect): Turn => ({
  seq: r.seq,
  role: r.role as Turn["role"],
  content: r.content as Block[],
  status: r.status as Turn["status"],
  clientId: r.clientId,
  createdAt: r.createdAt,
});

export async function loadTurns(sessionId: string): Promise<Turn[]> {
  const rows = await db.select().from(turns).where(eq(turns.sessionId, sessionId)).orderBy(turns.seq);
  return rows.map(toTurn);
}

export async function addTurn(
  userId: string,
  sessionId: string,
  t: { role: Turn["role"]; content: Block[]; status?: Turn["status"]; clientId?: string | null },
): Promise<Turn | null> {
  // seq is the next number in this session; the unique index stops two writers taking the same one.
  const [m] = await db.select({ n: max(turns.seq) }).from(turns).where(eq(turns.sessionId, sessionId));
  const rows = await db
    .insert(turns)
    .values({ userId, sessionId, seq: (m?.n ?? 0) + 1, role: t.role, content: t.content, status: t.status ?? "complete", clientId: t.clientId ?? null })
    .onConflictDoNothing()
    .returning();
  return rows[0] ? toTurn(rows[0]) : null;
}

export async function finishTurn(sessionId: string, seq: number, content: Block[], status: Turn["status"]) {
  await db.update(turns).set({ content, status }).where(and(eq(turns.sessionId, sessionId), eq(turns.seq, seq)));
}

export async function findToolRun(sessionId: string, key: string): Promise<Record<string, unknown> | null> {
  const [r] = await db.select().from(toolRuns).where(and(eq(toolRuns.sessionId, sessionId), eq(toolRuns.key, key)));
  return r?.result ?? null;
}

export async function claimToolRun(sessionId: string, key: string): Promise<boolean> {
  const rows = await db.insert(toolRuns).values({ sessionId, key, result: { pending: true } }).onConflictDoNothing().returning();
  return rows.length > 0;
}

export async function saveToolRun(sessionId: string, key: string, result: Record<string, unknown>) {
  await db.update(toolRuns).set({ result }).where(and(eq(toolRuns.sessionId, sessionId), eq(toolRuns.key, key)));
}

export async function releaseToolRun(sessionId: string, key: string) {
  await db.delete(toolRuns).where(and(eq(toolRuns.sessionId, sessionId), eq(toolRuns.key, key)));
}

export async function ownedSession(userId: string, sessionId: string) {
  if (!/^[0-9a-f-]{36}$/.test(sessionId)) return null;
  const [s] = await db.select().from(sessions).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  return s ?? null;
}

export async function setContextSummary(sessionId: string, summary: string, through: number) {
  await db.update(sessions).set({ contextSummary: summary, summarisedThrough: through }).where(eq(sessions.id, sessionId));
}

export async function lastActivity(sessionId: string, fallback: Date): Promise<Date> {
  const [r] = await db.select({ at: turns.createdAt }).from(turns).where(eq(turns.sessionId, sessionId)).orderBy(desc(turns.createdAt)).limit(1);
  return r?.at ?? fallback;
}
