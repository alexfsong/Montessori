// What routes and pages call to find the signed-in owner. The database decides, never the proxy alone.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { COOKIE, relyingParty, sameOrigin, userForToken } from "./auth";
import { dbStore } from "./auth-store";
import { guardOwner, guardSession } from "./route-guard";
import { ownerId } from "./service";
import { ownedSession } from "./turn-store";

export async function currentOwner(): Promise<string | null> {
  // Everything after this depends on the time (login expiry, stale replies), so Next must not prerender or prefetch it.
  await connection();
  const token = (await cookies()).get(COOKIE)?.value;
  const uid = await userForToken(dbStore, token);
  if (!uid) return null;
  return uid === (await ownerId()) ? uid : null; // only the owner can sign in until invitations exist
}

export async function requireOwnerPage(): Promise<string> {
  const uid = await currentOwner();
  if (!uid) redirect("/signin");
  return uid;
}

/** For route handlers: the owner's id, or a Response to return. Mutating calls also need our own Origin. */
export async function requireOwnerApi(req: Request, mutating = true): Promise<string | Response> {
  return guardOwner(req, mutating, { owner: currentOwner, env: process.env });
}

/** For routes under /api/sessions/[id]: the owner and their session, or a Response (403, 401 or 404). */
export async function requireOwnedSession(req: Request, id: string, mutating = true) {
  return guardSession(req, id, mutating, { owner: currentOwner, session: ownedSession, env: process.env });
}

export async function originOk(req: Request): Promise<Relying | Response> {
  try {
    const rp = relyingParty(process.env, req.url);
    if (!sameOrigin(req.headers.get("origin"), rp.origin)) return new Response("Forbidden", { status: 403 });
    return rp;
  } catch {
    return new Response("Not configured", { status: 500 });
  }
}
type Relying = import("./auth").Relying;
