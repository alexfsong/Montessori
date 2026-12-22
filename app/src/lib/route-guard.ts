// The checks every session route makes, with the lookups passed in so tests can fake them (no cookies or database).
import { relyingParty, sameOrigin } from "./auth";

export interface GuardDeps<S> {
  owner(): Promise<string | null>;
  session(userId: string, id: string): Promise<S | null>;
  env: Record<string, string | undefined>;
}

/** Order matters: Origin (mutating calls) → signed-in owner (401) → owned session (404, same for someone else's and a malformed id). */
export async function guardOwner<S>(req: Request, mutating: boolean, d: Pick<GuardDeps<S>, "owner" | "env">): Promise<string | Response> {
  if (mutating) {
    let ok = false;
    try { ok = sameOrigin(req.headers.get("origin"), relyingParty(d.env, req.url).origin); } catch { ok = false; }
    if (!ok) return new Response("Forbidden", { status: 403 });
  }
  return (await d.owner()) ?? new Response("Unauthorized", { status: 401 });
}

export async function guardSession<S>(req: Request, id: string, mutating: boolean, d: GuardDeps<S>): Promise<{ uid: string; session: S } | Response> {
  const uid = await guardOwner(req, mutating, d);
  if (uid instanceof Response) return uid;
  const session = await d.session(uid, id);
  return session ? { uid, session } : new Response("Not found", { status: 404 });
}
