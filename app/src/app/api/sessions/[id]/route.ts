import { shownTurns } from "@/lib/app-session";
import { requireOwnerApi } from "@/lib/session";
import { loadTurns, ownedSession } from "@/lib/turn-store";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await requireOwnerApi(req, false);
  if (uid instanceof Response) return uid;
  const s = await ownedSession(uid, (await params).id);
  if (!s) return new Response("Not found", { status: 404 });
  return Response.json({ ended: !!s.endedAt, ...shownTurns(await loadTurns(s.id)) });
}
