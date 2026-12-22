import { generateRegistrationOptions } from "@simplewebauthn/server";
import { checkSetupSecret, newChallenge } from "@/lib/auth";
import { dbStore } from "@/lib/auth-store";
import { originOk } from "@/lib/session";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { ownerId } from "@/lib/service";

// The secret arrives in the POST body, never in a URL.
export async function POST(req: Request) {
  const rp = await originOk(req);
  if (rp instanceof Response) return rp;
  const body = await req.json().catch(() => ({}));
  const check = await checkSetupSecret(dbStore, typeof body.secret === "string" ? body.secret : "");
  if (check === "locked") return Response.json({ error: "Too many tries. Wait 15 minutes." }, { status: 429 });
  if (check !== "ok") return Response.json({ error: "That did not work." }, { status: 401 });
  const uid = await ownerId();
  const have = await db.select().from(schema.passkeys).where(eq(schema.passkeys.userId, uid));
  const options = await generateRegistrationOptions({
    rpName: "Montessori",
    rpID: rp.rpID,
    userName: "owner",
    userID: new TextEncoder().encode(uid),
    attestationType: "none",
    excludeCredentials: have.map((p) => ({ id: p.credentialId, transports: p.transports as never })),
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
  const challengeId = await newChallenge(dbStore, "register", options.challenge);
  return Response.json({ options, challengeId });
}
