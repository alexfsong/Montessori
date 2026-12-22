import { cookies } from "next/headers";
import { COOKIE, endLogin } from "@/lib/auth";
import { dbStore } from "@/lib/auth-store";
import { originOk } from "@/lib/session";

export async function POST(req: Request) {
  const rp = await originOk(req);
  if (rp instanceof Response) return rp;
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endLogin(dbStore, token);
  jar.delete(COOKIE);
  return Response.json({ ok: true });
}
