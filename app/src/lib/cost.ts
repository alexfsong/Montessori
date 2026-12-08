import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";

// Per million tokens. Check against Anthropic's pricing page when models change.
// Cache writes are the 5-minute TTL rate (1.25x input).
const PRICES: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
};

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}

export function costOf(model: string, u: Usage): number {
  // An unknown model (a refusal fallback, say) is costed at the Opus rate
  // rather than failing the request; add its row when it shows up.
  const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
  return (
    (u.input_tokens * p.input +
      u.output_tokens * p.output +
      (u.cache_read_input_tokens ?? 0) * p.cacheRead +
      (u.cache_creation_input_tokens ?? 0) * p.cacheWrite) /
    1_000_000
  );
}

export async function logCall(userId: string, sessionId: string | null, role: string, model: string, u: Usage) {
  await db.insert(schema.modelCalls).values({
    userId,
    sessionId,
    role,
    model,
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    costUsd: costOf(model, u),
  });
}

export const hourlyLimit = () => Number(process.env.SPEND_ALERT_PER_HOUR ?? 10);

export async function lastHourCost(): Promise<number> {
  const since = new Date(Date.now() - 3_600_000);
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.modelCalls.costUsd}), 0)` })
    .from(schema.modelCalls)
    .where(gte(schema.modelCalls.createdAt, since));
  return Number(row.total);
}

// D21: tell the owner, at most once an hour, when the last 60 minutes of API
// use on the key cost more than the limit. Never stops anything.
export async function spendNotice(ownerId: string): Promise<string | null> {
  const cost = await lastHourCost();
  const limit = hourlyLimit();
  if (cost <= limit) return null;
  const [owner] = await db.select().from(schema.users).where(eq(schema.users.id, ownerId));
  if (owner?.spendAlertAt && Date.now() - owner.spendAlertAt.getTime() < 3_600_000) return null;
  await db.update(schema.users).set({ spendAlertAt: new Date() }).where(and(eq(schema.users.id, ownerId)));
  return `The last hour of API use cost $${cost.toFixed(2)}, more than the $${limit} an hour limit.`;
}
