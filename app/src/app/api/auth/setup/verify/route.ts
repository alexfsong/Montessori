import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { COOKIE, cookieOptions, startLogin, consumeChallenge } from "@/lib/auth";
import { dbStore } from "@/lib/auth-store";
import { originOk } from "@/lib/session";
import { db, schema } from "@/db";
import { ownerId } from "@/lib/service";

// A register challenge exists only because /setup/options saw the right secret.
export async function POST(req: Request) {
  const rp = await originOk(req);
  if (rp instanceof Response) return rp;
  const body = await req.json().catch(() => ({}));
  const challenge = await consumeChallenge(dbStore, String(body.challengeId ?? ""), "register");
  if (!challenge) return Response.json({ error: "Start again." }, { status: 400 });
  let info;
  try {
    const v = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
    });
    if (!v.verified) return Response.json({ error: "Not verified." }, { status: 400 });
    info = v.registrationInfo;
  } catch {
    return Response.json({ error: "Not verified." }, { status: 400 });
  }
  const uid = await ownerId();
  await db.insert(schema.passkeys).values({
    userId: uid,
    credentialId: info.credential.id,
    publicKey: Buffer.from(info.credential.publicKey).toString("base64url"),
    counter: info.credential.counter,
    transports: (info.credential.transports ?? []) as string[],
    label: typeof body.label === "string" ? body.label.slice(0, 60) : "",
  });
  const { token, expires } = await startLogin(dbStore, uid);
  (await cookies()).set(COOKIE, token, cookieOptions(expires));
  return Response.json({ ok: true });
}
