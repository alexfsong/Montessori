// Everything the MCP tools do. The chat model teaches; this code keeps the books.
import { and, asc, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { observe } from "./grader";
import { spendNotice } from "./cost";
import type { TopicInput } from "./topic-input";
import { sessionPatch } from "./transcript";
import { formatReport, retestReport } from "./retention";
import {
  applyLevel,
  day,
  grade,
  menuText,
  misconceptionStatus,
  nextCard,
  reviveCard,
  seedCard,
  type Confidence,
  type Verdict,
} from "./rules";

const { users, subjects, units, skills, skillLinks, skillState, misconceptions, sessions, checks, curriculumChanges } =
  schema;

const MAX_REVIEWS = 5;

export async function ownerId(): Promise<string> {
  const [u] = await db.select().from(users).where(eq(users.role, "owner")).limit(1);
  if (u) return u.id;
  const [created] = await db.insert(users).values({ name: "owner", role: "owner" }).returning();
  return created.id;
}

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "topic";

async function findSubject(userId: string, topic: string) {
  const all = await db.select().from(subjects).where(eq(subjects.userId, userId));
  const want = slugify(topic);
  return (
    all.find((s) => s.slug === want) ??
    all.find((s) => s.title.toLowerCase() === topic.toLowerCase()) ??
    all.find((s) => s.slug.includes(want) || want.includes(s.slug))
  );
}

async function subjectSkills(subjectId: string) {
  return db
    .select({ skill: skills, state: skillState })
    .from(skills)
    .leftJoin(skillState, eq(skillState.skillId, skills.id))
    .where(eq(skills.subjectId, subjectId))
    .orderBy(asc(skills.position));
}

// ---------- menu ----------

export interface TopicRow { slug: string; title: string; levels: number[]; updatedAt: Date }

/** The owner's topics, most recently studied first, as data. `myTopics` is this, as text for the chat. */
export async function topicList(userId: string): Promise<TopicRow[]> {
  const subs = await db.select().from(subjects).where(eq(subjects.userId, userId)).orderBy(desc(subjects.updatedAt));
  const out: TopicRow[] = [];
  for (const s of subs) {
    const rows = await subjectSkills(s.id);
    out.push({ slug: s.slug, title: s.title, levels: rows.map((r) => r.state?.level ?? 0), updatedAt: s.updatedAt });
  }
  return out;
}

export async function myTopics(userId: string): Promise<string> {
  return menuText(await topicList(userId));
}

// ---------- starting a session ----------

/** Starts a session on a topic. With `inSession`, that open session (which had no topic yet) becomes the topic's first. */
export async function startSession(userId: string, topic?: string, via: "chat" | "app" = "chat", inSession?: string) {
  let subject = topic ? await findSubject(userId, topic) : undefined;
  if (!subject && !topic) {
    // "continue" with no topic: the most recently studied one.
    [subject] = await db.select().from(subjects).where(eq(subjects.userId, userId)).orderBy(desc(subjects.updatedAt)).limit(1);
  }
  if (!subject) return { error: `No topic matches "${topic ?? ""}". Call my_topics, or create_topic to start it.` };

  const rows = await subjectSkills(subject.id);
  const now = new Date();
  const due = rows
    .filter((r) => r.state && r.state.level > 0 && r.state.due && r.state.due <= now)
    .sort((a, b) => a.state!.due!.getTime() - b.state!.due!.getTime())
    .slice(0, MAX_REVIEWS);
  const open = await db
    .select()
    .from(misconceptions)
    .where(and(eq(misconceptions.subjectId, subject.id), inArray(misconceptions.status, ["open", "watch"])));
  const focus = pickFocus(rows, subject.focus, await prereqs(subject.id));

  const n = subject.sessions + 1;
  await db.update(subjects).set({ sessions: n, updatedAt: now }).where(eq(subjects.id, subject.id));
  const agenda = { due: due.map((d) => d.skill.key), focus: focus?.skill.key ?? null };
  const [session] = inSession
    ? await db.update(sessions).set({ agenda: { ...agenda, intake: true } }).where(and(eq(sessions.id, inSession), eq(sessions.userId, userId))).returning()
    : await db.insert(sessions).values({ userId, subjectId: subject.id, via, agenda }).returning();

  const first = due[0]
    ? `Open with a review of ${due[0].skill.key} (${due[0].skill.name}) at level ${Math.min(due[0].state!.level, 4)}, in fresh wording, unannounced. Then work on the focus.`
    : `Go straight to a question on the focus skill.`;

  return {
    session_id: session.id,
    topic: subject.title,
    goal: subject.goal || "(none yet: ask once, briefly, what they want it for)",
    handover_notes: subject.notes,
    skills: rows.map((r) => ({
      key: r.skill.key,
      name: r.skill.name,
      kind: r.skill.kind,
      can_do: r.skill.canDo,
      level: r.state?.level ?? 0,
      target: r.skill.target,
      note: r.state?.note ?? "",
    })),
    misconceptions_to_probe: open.map((m) => ({ key: m.key, text: m.text, skills: m.skillKeys, status: m.status })),
    reviews_due: due.map((d) => ({ skill: d.skill.key, name: d.skill.name, probe_level: Math.min(d.state!.level, 4) })),
    focus: focus ? { key: focus.skill.key, name: focus.skill.name } : null,
    directive: first,
    later: subject.later,
    spending_notice: await spendNotice(userId),
  };
}

async function prereqs(subjectId: string) {
  const links = await db
    .select()
    .from(skillLinks)
    .where(and(eq(skillLinks.subjectId, subjectId), eq(skillLinks.kind, "prerequisite")));
  const map = new Map<string, string[]>();
  for (const l of links) map.set(l.toSkill, [...(map.get(l.toSkill) ?? []), l.fromSkill]);
  return map;
}

type Row = Awaited<ReturnType<typeof subjectSkills>>[number];

function pickFocus(rows: Row[], focusKey: string | null, pre: Map<string, string[]>) {
  const level = new Map(rows.map((r) => [r.skill.id, r.state?.level ?? 0]));
  const ready = (r: Row) => (pre.get(r.skill.id) ?? []).every((p) => (level.get(p) ?? 0) >= 3);
  const below = rows.filter((r) => (r.state?.level ?? 0) < r.skill.target && ready(r));
  return below.find((r) => r.skill.key === focusKey) ?? below[0] ?? null;
}

// ---------- recording a graded answer ----------

export interface CheckArgs {
  session_id: string;
  skill: string; // key, e.g. s3
  question: string;
  answer: string;
  probes_level: number;
  verdict: Verdict;
  prompted: boolean;
  confidence: Confidence;
  is_review: boolean;
  misconception?: string | null; // a known key (m2) or a new wrong idea in one sentence
  missing_fact?: string | null;
  recent_turns?: string;
  note?: string;
}

export async function recordCheck(userId: string, a: CheckArgs) {
  const [session] = await db.select().from(sessions).where(eq(sessions.id, a.session_id));
  if (!session) return { error: "Unknown session_id. Call start_session first." };
  if (!session.subjectId) return { error: "There is no topic yet: call create_topic first." };
  const subjectId = session.subjectId;
  const [row] = await db
    .select({ skill: skills, state: skillState })
    .from(skills)
    .leftJoin(skillState, eq(skillState.skillId, skills.id))
    .where(and(eq(skills.subjectId, subjectId), eq(skills.key, a.skill)));
  if (!row) return { error: `No skill ${a.skill} in this topic.` };

  const known = await db.select().from(misconceptions).where(eq(misconceptions.subjectId, subjectId));
  let verdict = a.verdict;
  let prompted = a.prompted;
  let confidence = a.confidence;
  let misconception = a.misconception ?? null;
  let missingFact = a.missing_fact ?? null;
  let gradedBy = "chat";
  let chatVerdict: string | null = null;

  if (process.env.REGRADE === "on") {
    const o = await observe(
      {
        skill: row.skill.name,
        canDo: row.skill.canDo,
        probesLevel: a.probes_level,
        question: a.question,
        answer: a.answer,
        recentTurns: a.recent_turns,
        knownMisconceptions: known.filter((m) => m.status !== "resolved").map((m) => m.text),
      },
      { userId, sessionId: session.id },
    );
    if (o) {
      chatVerdict = a.verdict;
      ({ verdict, prompted, confidence } = o);
      misconception = o.misconception ?? misconception;
      missingFact = o.missing_fact ?? missingFact;
      gradedBy = "observer";
    }
  }

  // Misconceptions: match a key or the exact text, else record a new one.
  let mKey: string | null = null;
  if (misconception) {
    const hit = known.find((m) => m.key === misconception || m.text.toLowerCase() === misconception!.toLowerCase());
    if (hit) {
      const keys = Array.from(new Set([...hit.skillKeys, a.skill]));
      const seen = hit.seen + 1;
      await db
        .update(misconceptions)
        .set({ seen, skillKeys: keys, lastSeen: new Date(), goodDays: [], status: misconceptionStatus(seen, keys.length, []) })
        .where(eq(misconceptions.id, hit.id));
      mKey = hit.key;
    } else {
      mKey = `m${known.length + 1}`;
      await db.insert(misconceptions).values({ userId, subjectId, key: mKey, text: misconception, skillKeys: [a.skill] });
    }
  } else if (verdict === "right" && !prompted) {
    // A correct unprompted answer on a skill counts toward resolving its misconceptions.
    for (const m of known.filter((m) => m.status !== "resolved" && m.skillKeys.includes(a.skill))) {
      const goodDays = Array.from(new Set([...m.goodDays, day(new Date())]));
      await db
        .update(misconceptions)
        .set({ goodDays, status: misconceptionStatus(m.seen, m.skillKeys.length, goodDays) })
        .where(eq(misconceptions.id, m.id));
    }
  }

  await db.insert(checks).values({
    userId,
    sessionId: session.id,
    subjectId,
    skillId: row.skill.id,
    question: a.question,
    answer: a.answer,
    probesLevel: a.probes_level,
    verdict,
    prompted,
    confidence,
    isReview: a.is_review,
    misconceptionKey: mKey,
    missingFact,
    gradedBy,
    chatVerdict,
    note: a.note ?? "",
  });

  const before = {
    level: row.state?.level ?? 0,
    pendingCorrect: row.state?.pendingCorrect ?? 0,
    pendingUnprompted: row.state?.pendingUnprompted ?? false,
    lapses: row.state?.lapses ?? 0,
  };
  const after = applyLevel(before, { verdict, probesLevel: a.probes_level, prompted, isReview: a.is_review });
  const card = nextCard(row.state?.card ?? null, grade(verdict, confidence));
  const values = {
    level: after.level,
    pendingCorrect: after.pendingCorrect,
    pendingUnprompted: after.pendingUnprompted,
    lapses: after.lapses,
    card: card as unknown as Record<string, unknown>,
    due: card.due,
    updatedAt: new Date(),
  };
  await db
    .insert(skillState)
    .values({ skillId: row.skill.id, userId, ...values })
    .onConflictDoUpdate({ target: skillState.skillId, set: values });
  await db.update(subjects).set({ updatedAt: new Date() }).where(eq(subjects.id, subjectId));

  return {
    recorded: true,
    graded_by: gradedBy,
    ...(gradedBy === "observer" && chatVerdict !== verdict ? { observer_verdict: verdict } : {}),
    level: after.level,
    level_change: after.changed,
    directive: await nextDirective(session.id, subjectId, row.skill.key, row.skill.name, after.changed, after.level, missingFact),
    spending_notice: await spendNotice(userId),
  };
}

async function nextDirective(
  sessionId: string,
  subjectId: string,
  key: string,
  name: string,
  changed: number,
  level: number,
  missingFact: string | null,
): Promise<string> {
  const recent = await db
    .select({ verdict: checks.verdict, skillId: checks.skillId, isReview: checks.isReview, key: skills.key })
    .from(checks)
    .innerJoin(skills, eq(skills.id, checks.skillId))
    .where(eq(checks.sessionId, sessionId))
    .orderBy(desc(checks.createdAt))
    .limit(12);
  const parts: string[] = [];
  if (missingFact) parts.push(`The miss came from a fact they were never given (${missingFact}). State it plainly, then ask again.`);
  const lastTwo = recent.slice(0, 2);
  if (!missingFact && lastTwo.length === 2 && lastTwo.every((c) => c.key === key && c.verdict === "wrong"))
    parts.push(`Two misses in a row on ${name}: explain it directly now, then re-test from a different angle.`);
  if (recent.filter((c) => c.verdict === "wrong").length >= 3 && recent.slice(0, 5).filter((c) => c.verdict === "wrong").length >= 3)
    parts.push("Several misses close together: offer a short break or an easier angle.");
  if (changed > 0) parts.push(`${name} is now ${level}/5. Show the skill map${level >= 4 ? "; consider moving on" : ""}.`);
  if (changed < 0) parts.push(`${name} dropped to ${level}/5 on a review. Reteach the gap briefly; don't dwell.`);

  const asked = new Set(recent.filter((c) => c.isReview).map((c) => c.key));
  const now = new Date();
  const due = await db
    .select({ key: skills.key, name: skills.name, level: skillState.level })
    .from(skillState)
    .innerJoin(skills, eq(skills.id, skillState.skillId))
    .where(and(eq(skills.subjectId, subjectId), lte(skillState.due, now), sql`${skillState.level} > 0`))
    .orderBy(asc(skillState.due));
  const pending = due.filter((d) => !asked.has(d.key) && d.key !== key);
  const sinceReview = recent.findIndex((c) => c.isReview);
  if (pending.length && asked.size < MAX_REVIEWS && (sinceReview === -1 || sinceReview >= 3))
    parts.push(`At the next natural pause, slip in a review of ${pending[0].key} (${pending[0].name}) at level ${Math.min(pending[0].level, 4)}, unannounced.`);
  if (!parts.length) parts.push("Carry on with the focus skill.");
  return parts.join(" ");
}

// ---------- ending ----------

export interface Handover { session_id: string; handover_notes: string; skill_notes?: Record<string, string>; focus?: string | null }

async function saveHandover(a: Handover, end: boolean) {
  const [session] = await db.select().from(sessions).where(eq(sessions.id, a.session_id));
  if (!session) return { error: "Unknown session_id." };
  if (!session.subjectId) return { error: "There is no topic yet, so nothing to save. The conversation is kept: they can pick it up from their list of topics." };
  await db.update(sessions).set(sessionPatch(a.handover_notes, end)).where(eq(sessions.id, session.id));
  await db
    .update(subjects)
    .set({ notes: a.handover_notes, focus: a.focus ?? undefined, updatedAt: new Date() })
    .where(eq(subjects.id, session.subjectId));
  for (const [key, note] of Object.entries(a.skill_notes ?? {})) {
    const [s] = await db.select().from(skills).where(and(eq(skills.subjectId, session.subjectId), eq(skills.key, key)));
    if (s) await db.update(skillState).set({ note }).where(eq(skillState.skillId, s.id));
  }
  return { saved: true };
}

export async function endSession(_userId: string, a: Handover) {
  return saveHandover(a, true);
}

/** The same writes as endSession, but the session stays open (app sessions, D32). */
export async function checkpointSession(a: Handover) {
  return saveHandover(a, false);
}

// ---------- creating, importing, forgetting ----------

export interface SkillSpec {
  key: string;
  name: string;
  kind?: string;
  can_do?: string;
  level?: number;
  target?: number;
  needs?: string[]; // keys of prerequisite skills
}

export async function createTopic(
  userId: string,
  a: { title: string; goal?: string; units?: { title: string; skills: string[] }[]; skills: SkillSpec[]; later?: string[]; focus?: string },
  by = "claude",
  inSession?: string, // the web app's session this topic came out of: it gets the topic in the same transaction
) {
  const slug = slugify(a.title);
  // The same topic, not a similar name: "Kubernetes networking" may sit beside "Kubernetes".
  const [same] = await db.select().from(subjects).where(and(eq(subjects.userId, userId), eq(subjects.slug, slug)));
  if (same) return { error: `A topic "${same.title}" already exists.` };
  return db.transaction(async (tx) => {
    const [subject] = await tx
      .insert(subjects)
      .values({ userId, slug, title: a.title, goal: a.goal ?? "", later: a.later ?? [], focus: a.focus ?? null })
      .returning();
    const unitList = a.units?.length ? a.units : [{ title: a.title, skills: a.skills.map((s) => s.key) }];
    const unitOf = new Map<string, string>();
    for (const [i, u] of unitList.entries()) {
      const [row] = await tx.insert(units).values({ userId, subjectId: subject.id, title: u.title, position: i }).returning();
      for (const k of u.skills) unitOf.set(k, row.id);
    }
    const ids = new Map<string, string>();
    for (const [i, s] of a.skills.entries()) {
      const [row] = await tx
        .insert(skills)
        .values({
          userId,
          subjectId: subject.id,
          unitId: unitOf.get(s.key) ?? null,
          key: s.key,
          name: s.name,
          canDo: s.can_do ?? "",
          kind: s.kind ?? "principle",
          position: i,
          target: s.target ?? 4,
        })
        .returning();
      ids.set(s.key, row.id);
      const level = s.level ?? 0;
      const card = level > 0 ? seedCard(level) : null;
      await tx.insert(skillState).values({
        skillId: row.id,
        userId,
        level,
        card: card as unknown as Record<string, unknown>,
        due: card?.due ?? null,
      });
    }
    for (const s of a.skills)
      for (const n of s.needs ?? [])
        if (ids.has(n))
          await tx.insert(skillLinks).values({ userId, subjectId: subject.id, fromSkill: ids.get(n)!, toSkill: ids.get(s.key)!, kind: "prerequisite" });
    await tx.insert(curriculumChanges).values({ userId, subjectId: subject.id, by, change: { created: a } });
    if (inSession) await tx.update(sessions).set({ subjectId: subject.id }).where(and(eq(sessions.id, inSession), eq(sessions.userId, userId), isNull(sessions.subjectId)));
    return { created: subject.title, slug, skills: a.skills.length };
  });
}

/** create_topic and start_session in one, for a web app session with no topic yet. Safe to repeat: a second call returns the same topic. */
export async function createTopicInSession(userId: string, sessionId: string, a: TopicInput) {
  const load = async () => (await db.select().from(sessions).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId))))[0];
  let session = await load();
  if (!session) return { error: "Unknown session_id." };
  const had = !!session.subjectId;
  if (!had) {
    const made = await createTopic(userId, a, "claude", sessionId);
    if ("error" in made) return { error: `${made.error} They can continue it from their list of topics, or pick another name for this one.` };
    session = await load();
  }
  const [subject] = await db.select().from(subjects).where(eq(subjects.id, session.subjectId!));
  let start = (session.agenda as { start?: Record<string, unknown> }).start;
  if (!start) {
    start = await startSession(userId, subject.slug, "app", sessionId);
    if ("error" in start) return { error: String(start.error) };
    await db.update(sessions).set({ agenda: sql`${sessions.agenda} || ${JSON.stringify({ start })}::jsonb` }).where(eq(sessions.id, sessionId));
  }
  return {
    created: subject.title,
    ...(had ? { note: "This session already had its topic, so nothing new was created. For another topic, they go back to their topics and press New topic." } : {}),
    ...start,
  };
}

// One-time import of a v2 `learn/` topic document (and optionally its logs).
/* eslint-disable @typescript-eslint/no-explicit-any -- v2 documents are untyped JSON from the old artifact database */
export async function importTopic(userId: string, doc: Record<string, any>, logs: Record<string, any>[] = []) {
  const subs = Object.entries(doc.subskills ?? {}) as [string, any][];
  subs.sort((x, y) => (x[1].order ?? 0) - (y[1].order ?? 0));
  const created = await createTopic(
    userId,
    {
      title: doc.title,
      goal: doc.goal ?? "",
      later: doc.later ?? [],
      focus: doc.focus ?? undefined,
      skills: subs.map(([key, s]) => ({ key, name: s.name, kind: s.kind, level: s.level ?? 0, target: s.target ?? 4 })),
    },
    "import",
  );
  if ("error" in created) return created;
  const [subject] = await db.select().from(subjects).where(and(eq(subjects.userId, userId), eq(subjects.slug, created.slug)));
  await db.update(subjects).set({ notes: doc.notes ?? "", sessions: doc.sessions ?? 0, updatedAt: doc.updated ? new Date(doc.updated) : new Date() }).where(eq(subjects.id, subject.id));
  const rows = await subjectSkills(subject.id);
  const byKey = new Map(rows.map((r) => [r.skill.key, r.skill.id]));

  // Notes and review dates carry over; the old box ladder maps to a seeded card due on the same day.
  for (const [key, s] of subs) if (s.note) await db.update(skillState).set({ note: s.note }).where(eq(skillState.skillId, byKey.get(key)!));
  for (const r of Object.values(doc.reviews ?? {}) as any[]) {
    const id = byKey.get(r.ref);
    if (id && r.due) await db.update(skillState).set({ due: new Date(r.due), lapses: r.lapses ?? 0 }).where(eq(skillState.skillId, id));
  }
  for (const [key, m] of Object.entries(doc.misconceptions ?? {}) as [string, any][]) {
    await db.insert(misconceptions).values({
      userId,
      subjectId: subject.id,
      key,
      text: m.text,
      skillKeys: m.subs ?? [],
      seen: m.seen ?? 1,
      status: m.status === "resolved" ? "resolved" : misconceptionStatus(m.seen ?? 1, (m.subs ?? []).length, []),
      lastSeen: m.last ? new Date(m.last) : new Date(),
    });
  }
  let n = 0;
  for (const log of logs)
    for (const c of Object.values(log.checks ?? {}) as any[]) {
      const id = byKey.get(c.sub);
      if (!id) continue;
      await db.insert(checks).values({
        userId,
        subjectId: subject.id,
        skillId: id,
        question: c.q ?? "",
        answer: c.a ?? "",
        probesLevel: Number(c.level ?? 0),
        verdict: c.v === "correct" ? "right" : c.v === "incorrect" ? "wrong" : (c.v ?? "partial"),
        prompted: !!c.prompted,
        confidence: c.conf ?? "medium",
        isReview: !!c.review,
        gradedBy: "import",
      });
      n++;
    }
  return { imported: doc.title, skills: rows.length, checks: n };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function forgetTopic(userId: string, topic: string) {
  const s = await findSubject(userId, topic);
  if (!s) return { error: `No topic matches "${topic}".` };
  await db.delete(subjects).where(eq(subjects.id, s.id));
  return { forgotten: s.title };
}

export async function addSkills(userId: string, a: { topic: string; skills: SkillSpec[]; goal?: string; later?: string[] }) {
  const s = await findSubject(userId, a.topic);
  if (!s) return { error: `No topic matches "${a.topic}".` };
  const rows = await subjectSkills(s.id);
  let pos = rows.length;
  for (const sk of a.skills) {
    if (rows.some((r) => r.skill.key === sk.key)) continue;
    const [row] = await db
      .insert(skills)
      .values({ userId, subjectId: s.id, key: sk.key, name: sk.name, canDo: sk.can_do ?? "", kind: sk.kind ?? "principle", position: pos++, target: sk.target ?? 4 })
      .returning();
    await db.insert(skillState).values({ skillId: row.id, userId, level: sk.level ?? 0 });
  }
  await db
    .update(subjects)
    .set({ goal: a.goal ?? s.goal, later: a.later ?? s.later, updatedAt: new Date() })
    .where(eq(subjects.id, s.id));
  await db.insert(curriculumChanges).values({ userId, subjectId: s.id, by: "claude", change: { added: a } });
  return { updated: s.title };
}

export { reviveCard };

// ---------- did it stick? (D29) ----------

export async function retentionText(): Promise<string> {
  const userId = await ownerId();
  const subs = await db.select().from(subjects).where(eq(subjects.userId, userId)).orderBy(asc(subjects.title));
  if (!subs.length) return "No topics yet.";
  const out: string[] = [];
  for (const s of subs) {
    const sk = await db.select({ id: skills.id, target: skills.target }).from(skills).where(eq(skills.subjectId, s.id));
    const rows = await db
      .select({
        skillId: checks.skillId,
        createdAt: checks.createdAt,
        verdict: checks.verdict,
        probesLevel: checks.probesLevel,
        prompted: checks.prompted,
        isReview: checks.isReview,
      })
      .from(checks)
      .where(eq(checks.subjectId, s.id));
    out.push(formatReport(s.title, retestReport(sk, rows as Parameters<typeof retestReport>[1])));
  }
  return out.join("\n\n") + "\n";
}
