import { endFromCheckpoint } from "@/lib/app-session";
import { requireOwnedSession } from "@/lib/session";

// "Stop for today": the latest checkpoint is already the handover, so this only closes the session.
// A new topic still being worked out has no notes to pick up from, so stopping keeps it open; `discard` removes it from the list.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await requireOwnedSession(req, (await params).id);
  if (g instanceof Response) return g;
  const s = g.session;
  const body = (await req.json().catch(() => ({}))) as { discard?: unknown };
  if (s.subjectId || body.discard === true) await endFromCheckpoint(s.id);
  return Response.json({ ok: true });
}
