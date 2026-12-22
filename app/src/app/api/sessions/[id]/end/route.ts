import { endFromCheckpoint } from "@/lib/app-session";
import { requireOwnedSession } from "@/lib/session";

// "Stop for today": the latest checkpoint is already the handover, so this only closes the session.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await requireOwnedSession(req, (await params).id);
  if (g instanceof Response) return g;
  const { uid, session: s } = g;
  await endFromCheckpoint(s.id);
  return Response.json({ ok: true });
}
