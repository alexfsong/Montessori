import { shownTurns } from "@/lib/app-session";
import { requireOwnedSession } from "@/lib/session";
import { loadTurns } from "@/lib/turn-store";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await requireOwnedSession(req, (await params).id, false);
  if (g instanceof Response) return g;
  const s = g.session;
  return Response.json({ ended: !!s.endedAt, ...shownTurns(await loadTurns(s.id)) });
}
