// What routes and pages call to find the signed-in owner. The database decides, never the proxy alone.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, relyingParty, sameOrigin, userForToken } from "./auth";
import { dbStore } from "./auth-store";
import { ownerId } from "./service";

export async function currentOwner(): Promise<string | null> {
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
  if (mutating) {
    let ok = false;
    try { ok = sameOrigin(req.headers.get("origin"), relyingParty(process.env, req.url).origin); } catch { ok = false; }
    if (!ok) return new Response("Forbidden", { status: 403 });
  }
  const uid = await currentOwner();
  return uid ?? new Response("Unauthorized", { status: 401 });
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
