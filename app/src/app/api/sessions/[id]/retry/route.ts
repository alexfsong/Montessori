import { buildCtx, dbService, forUser } from "@/lib/app-session";
import { anthropicClient } from "@/lib/anthropic-client";
import { requireOwnedSession } from "@/lib/session";
import { answerLast } from "@/lib/tutor";

export const maxDuration = 300;

// Generates the reply again for the last message. Does nothing if it already has one.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await requireOwnedSession(req, (await params).id);
  if (g instanceof Response) return g;
  const { uid, session: s } = g;
  if (s.endedAt) return Response.json({ error: "This session has ended." }, { status: 409 });
  const r = await answerLast(buildCtx(uid, s), forUser(uid), dbService(uid), anthropicClient);
  return Response.json({ ok: r.ok, error: r.error });
}
