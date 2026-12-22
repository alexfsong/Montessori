import { openAppSession } from "@/lib/app-session";
import { requireOwnerApi } from "@/lib/session";

// Continue a topic: resumes the open session if there is one, or starts a new one.
export async function POST(req: Request) {
  const uid = await requireOwnerApi(req);
  if (uid instanceof Response) return uid;
  const body = (await req.json().catch(() => ({}))) as { slug?: unknown };
  if (typeof body.slug !== "string") return Response.json({ error: "slug required" }, { status: 400 });
  const r = await openAppSession(uid, body.slug);
  return "error" in r ? Response.json(r, { status: 404 }) : Response.json(r);
}
