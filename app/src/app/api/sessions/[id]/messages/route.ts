import { after } from "next/server";
import { OPEN_ID, buildCtx, dbService, dbSink, forUser } from "@/lib/app-session";
import { anthropicClient } from "@/lib/anthropic-client";
import { requireOwnerApi } from "@/lib/session";
import { receive, summarise, summaryDue } from "@/lib/tutor";
import { contextWindow } from "@/lib/transcript";
import { ownedSession } from "@/lib/turn-store";

export const maxDuration = 300;

// The learner's message is saved first; then the reply. The same clientId again is a retry, not a new answer.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await requireOwnerApi(req);
  if (uid instanceof Response) return uid;
  const s = await ownedSession(uid, (await params).id);
  if (!s) return new Response("Not found", { status: 404 });
  if (s.endedAt) return Response.json({ error: "This session has ended." }, { status: 409 });
  const body = (await req.json().catch(() => ({}))) as { clientId?: unknown; message?: unknown };
  const { clientId, message } = body;
  if (typeof clientId !== "string" || !clientId || clientId === OPEN_ID || clientId.length > 100 || typeof message !== "string" || !message.trim() || message.length > 20_000)
    return Response.json({ error: "A message and a clientId are required." }, { status: 400 });

  const ctx = buildCtx(uid, s);
  const store = forUser(uid);
  const r = await receive(ctx, store, dbService(uid), anthropicClient, clientId, message);
  if (r.ok && !r.duplicate) after(() => notes(uid, s.id, r.checks));
  return Response.json({ ok: r.ok, error: r.error });
}

async function notes(uid: string, sessionId: string, checks: number) {
  const fresh = await ownedSession(uid, sessionId);
  if (!fresh) return;
  const ctx = buildCtx(uid, fresh);
  const store = forUser(uid);
  const turns = await store.load(sessionId);
  const w = contextWindow(turns, ctx.summarisedThrough, new Date());
  const typed = turns.filter((t) => t.role === "user" && t.content.some((b) => b.type === "text")).length;
  if (summaryDue(checks, w, typed)) await summarise(ctx, store, anthropicClient, dbSink(sessionId));
}
