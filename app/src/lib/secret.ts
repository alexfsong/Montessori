import { timingSafeEqual } from "node:crypto";

// Until sign-in exists, the server is reached only through a long secret in the URL.
export function allowed(secret: string): boolean {
  const want = process.env.MCP_SECRET ?? "";
  if (want.length < 32) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}
