import { and, eq, gt, lte, count } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AuthStore } from "./auth";

const { loginSessions, authChallenges } = schema;

export const dbStore: AuthStore = {
  async createSession(tokenHash, userId, expiresAt) {
    await db.insert(loginSessions).values({ tokenHash, userId, expiresAt });
  },
  async findSession(tokenHash) {
    const [r] = await db.select().from(loginSessions).where(eq(loginSessions.tokenHash, tokenHash)).limit(1);
    return r ? { userId: r.userId, expiresAt: r.expiresAt } : null;
  },
  async deleteSession(tokenHash) {
    await db.delete(loginSessions).where(eq(loginSessions.tokenHash, tokenHash));
  },
  async saveChallenge(purpose, challenge, expiresAt) {
    // Old rows (including spent failure records) are swept as new ones arrive.
    await db.delete(authChallenges).where(lte(authChallenges.expiresAt, new Date(Date.now() - 3_600_000)));
    const [r] = await db.insert(authChallenges).values({ purpose, challenge, expiresAt }).returning();
    return r.id;
  },
  async takeChallenge(id, purpose) {
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    const [r] = await db
      .delete(authChallenges)
      .where(and(eq(authChallenges.id, id), eq(authChallenges.purpose, purpose)))
      .returning();
    return r ? { challenge: r.challenge, expiresAt: r.expiresAt } : null;
  },
  async addFailure(at) {
    await db.insert(authChallenges).values({ purpose: "setup_fail", challenge: "", expiresAt: new Date(at.getTime() + 15 * 60_000) });
  },
  async failuresSince(since) {
    // A failure row expires 15 minutes after it was made, so "since" is expiresAt > since + 15 min.
    const [r] = await db
      .select({ n: count() })
      .from(authChallenges)
      .where(and(eq(authChallenges.purpose, "setup_fail"), gt(authChallenges.expiresAt, new Date(since.getTime() + 15 * 60_000))));
    return r?.n ?? 0;
  },
};
