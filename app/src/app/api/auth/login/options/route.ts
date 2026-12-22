import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { newChallenge } from "@/lib/auth";
import { dbStore } from "@/lib/auth-store";
import { originOk } from "@/lib/session";

// Discoverable credentials: no username is asked for or revealed.
export async function POST(req: Request) {
  const rp = await originOk(req);
  if (rp instanceof Response) return rp;
  const options = await generateAuthenticationOptions({ rpID: rp.rpID, userVerification: "preferred" });
  const challengeId = await newChallenge(dbStore, "login", options.challenge);
  return Response.json({ options, challengeId });
}
