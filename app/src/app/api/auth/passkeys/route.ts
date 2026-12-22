import { and, eq } from "drizzle-orm";
import { requireOwnerApi } from "@/lib/session";
import { db, schema } from "@/db";

// Remove one passkey. The last one cannot be removed from here: /setup is the way back in, but a spare is wiser.
export async function DELETE(req: Request) {
  const uid = await requireOwnerApi(req);
  if (uid instanceof Response) return uid;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "Bad id" }, { status: 400 });
  const all = await db.select().from(schema.passkeys).where(eq(schema.passkeys.userId, uid));
  if (all.length <= 1) return Response.json({ error: "Keep at least one passkey." }, { status: 409 });
  await db.delete(schema.passkeys).where(and(eq(schema.passkeys.id, id), eq(schema.passkeys.userId, uid)));
  // A lost device's login must not outlive its passkey: every login ends, and the owner signs in again.
  await db.delete(schema.loginSessions).where(eq(schema.loginSessions.userId, uid));
  return Response.json({ ok: true });
}
