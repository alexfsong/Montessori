import { endFromCheckpoint } from "@/lib/app-session";
import { requireOwnerApi } from "@/lib/session";
import { ownedSession } from "@/lib/turn-store";

// "Stop for today": the latest checkpoint is already the handover, so this only closes the session.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await requireOwnerApi(req);
  if (uid instanceof Response) return uid;
  const s = await ownedSession(uid, (await params).id);
  if (!s) return new Response("Not found", { status: 404 });
  await endFromCheckpoint(s.id);
  return Response.json({ ok: true });
}
