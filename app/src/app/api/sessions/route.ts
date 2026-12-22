import { openAppSession, openNewTopic } from "@/lib/app-session";
import { requireOwnerApi } from "@/lib/session";

// Continue a topic (slug): resumes the open session if there is one, or starts a new one.
// New topic (newTopic: what they want to learn): opens a session that has no topic yet.
export async function POST(req: Request) {
  const uid = await requireOwnerApi(req);
  if (uid instanceof Response) return uid;
  const body = (await req.json().catch(() => ({}))) as { slug?: unknown; newTopic?: unknown };
  if (typeof body.newTopic === "string") {
    const text = body.newTopic.trim();
    if (!text || text.length > 2000) return Response.json({ error: "Say what you want to learn, in a sentence or two." }, { status: 400 });
    return Response.json(await openNewTopic(uid, text));
  }
  if (typeof body.slug !== "string") return Response.json({ error: "slug required" }, { status: 400 });
  const r = await openAppSession(uid, body.slug);
  return "error" in r ? Response.json(r, { status: 404 }) : Response.json(r);
}
