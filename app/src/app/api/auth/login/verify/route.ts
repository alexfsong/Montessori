import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { COOKIE, cookieOptions, startLogin, consumeChallenge } from "@/lib/auth";
import { dbStore } from "@/lib/auth-store";
import { originOk } from "@/lib/session";
import { db, schema } from "@/db";
import { ownerId } from "@/lib/service";

// Sign-in never creates a credential: it only checks one that /setup made.
export async function POST(req: Request) {
  const rp = await originOk(req);
  if (rp instanceof Response) return rp;
  const body = await req.json().catch(() => ({}));
  const challenge = await consumeChallenge(dbStore, String(body.challengeId ?? ""), "login");
  const fail = () => Response.json({ error: "That did not work." }, { status: 401 });
  if (!challenge) return fail();
  const [pk] = await db
    .select()
    .from(schema.passkeys)
    .where(eq(schema.passkeys.credentialId, String(body.response?.id ?? "")))
    .limit(1);
  if (!pk || pk.userId !== (await ownerId())) return fail();
  try {
    const v = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      credential: {
        id: pk.credentialId,
        publicKey: new Uint8Array(Buffer.from(pk.publicKey, "base64url")),
        counter: pk.counter,
        transports: pk.transports as never,
      },
    });
    if (!v.verified) return fail();
    await db
      .update(schema.passkeys)
      .set({ counter: v.authenticationInfo.newCounter, lastUsedAt: new Date() })
      .where(eq(schema.passkeys.id, pk.id));
  } catch {
    return fail();
  }
  const { token, expires } = await startLogin(dbStore, pk.userId);
  (await cookies()).set(COOKIE, token, cookieOptions(expires));
  return Response.json({ ok: true });
}
