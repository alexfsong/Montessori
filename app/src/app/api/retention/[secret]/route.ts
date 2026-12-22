import { allowed } from "@/lib/secret";
import { retentionText } from "@/lib/service";

// For the owner to read in a browser. Not an MCP tool: the tutor never sees it (D29).
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ secret: string }> }) {
  const { secret } = await ctx.params;
  if (!allowed(secret)) return new Response("Not found", { status: 404 });
  return new Response(await retentionText(), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
