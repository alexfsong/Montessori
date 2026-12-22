import { buildCtx, dbService, forUser } from "@/lib/app-session";
import { anthropicClient } from "@/lib/anthropic-client";
import { requireOwnerApi } from "@/lib/session";
import { answerLast } from "@/lib/tutor";
import { ownedSession } from "@/lib/turn-store";

export const maxDuration = 300;

// Generates the reply again for the last message. Does nothing if it already has one.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await requireOwnerApi(req);
  if (uid instanceof Response) return uid;
  const s = await ownedSession(uid, (await params).id);
  if (!s) return new Response("Not found", { status: 404 });
  if (s.endedAt) return Response.json({ error: "This session has ended." }, { status: 409 });
  const r = await answerLast(buildCtx(uid, s), forUser(uid), dbService(uid), anthropicClient);
  return Response.json({ ok: r.ok, error: r.error });
}
