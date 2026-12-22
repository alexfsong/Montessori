import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  index,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const userId = () => uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" });

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  role: text("role").notNull().default("owner"), // owner | learner
  spendAlertAt: timestamp("spend_alert_at", { withTimezone: true }),
  createdAt: created(),
});

export const subjects = pgTable(
  "subjects",
  {
    id: id(),
    userId: userId(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    goal: text("goal").notNull().default(""),
    context: text("context").notNull().default(""),
    notes: text("notes").notNull().default(""), // handover for the next session
    later: jsonb("later").$type<string[]>().notNull().default([]),
    focus: text("focus"), // skill key
    sessions: integer("sessions").notNull().default(0),
    status: text("status").notNull().default("active"), // active | done
    createdAt: created(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("subjects_user_slug").on(t.userId, t.slug)],
);

export const units = pgTable("units", {
  id: id(),
  userId: userId(),
  subjectId: uuid("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  position: integer("position").notNull(),
  laidOut: boolean("laid_out").notNull().default(true),
});

export const skills = pgTable(
  "skills",
  {
    id: id(),
    userId: userId(),
    subjectId: uuid("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    unitId: uuid("unit_id").references(() => units.id, { onDelete: "set null" }),
    key: text("key").notNull(), // s1, s2 ... stable within a subject
    name: text("name").notNull(),
    canDo: text("can_do").notNull().default(""),
    kind: text("kind").notNull().default("principle"), // fact | pattern | principle | mixed
    position: integer("position").notNull(),
    target: integer("target").notNull().default(4),
  },
  (t) => [uniqueIndex("skills_subject_key").on(t.subjectId, t.key)],
);

// Links stay inside one subject (D23).
export const skillLinks = pgTable("skill_links", {
  id: id(),
  userId: userId(),
  subjectId: uuid("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
  fromSkill: uuid("from_skill").notNull().references(() => skills.id, { onDelete: "cascade" }),
  toSkill: uuid("to_skill").notNull().references(() => skills.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // prerequisite | confusable | covers
  weight: doublePrecision("weight").notNull().default(1),
});

export type StoredCard = Record<string, unknown>;

export const skillState = pgTable("skill_state", {
  skillId: uuid("skill_id").primaryKey().references(() => skills.id, { onDelete: "cascade" }),
  userId: userId(),
  level: integer("level").notNull().default(0),
  pendingCorrect: integer("pending_correct").notNull().default(0),
  pendingUnprompted: boolean("pending_unprompted").notNull().default(false),
  card: jsonb("card").$type<StoredCard>(),
  due: timestamp("due", { withTimezone: true }),
  lapses: integer("lapses").notNull().default(0),
  note: text("note").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const misconceptions = pgTable("misconceptions", {
  id: id(),
  userId: userId(),
  subjectId: uuid("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
  key: text("key").notNull(), // m1, m2 ...
  text: text("text").notNull(),
  skillKeys: jsonb("skill_keys").$type<string[]>().notNull().default([]),
  seen: integer("seen").notNull().default(1),
  status: text("status").notNull().default("watch"), // watch (seen once) | open | resolved
  goodDays: jsonb("good_days").$type<string[]>().notNull().default([]),
  lastSeen: timestamp("last_seen", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: id(),
  userId: userId(),
  // null while a new topic is being worked out in the web app: the conversation comes before the topic (D33)
  subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "cascade" }),
  via: text("via").notNull().default("chat"), // chat | app
  agenda: jsonb("agenda").$type<Record<string, unknown>>().notNull().default({}),
  summary: text("summary").notNull().default(""),
  contextSummary: text("context_summary").notNull().default(""), // running summary of older turns (D32)
  summarisedThrough: integer("summarised_through").notNull().default(0), // turns up to this seq are in contextSummary
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const checks = pgTable(
  "checks",
  {
    id: id(),
    userId: userId(),
    sessionId: uuid("session_id").references(() => sessions.id, { onDelete: "set null" }),
    subjectId: uuid("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
    skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    probesLevel: integer("probes_level").notNull(),
    verdict: text("verdict").notNull(), // right | partial | wrong
    prompted: boolean("prompted").notNull(),
    confidence: text("confidence").notNull().default("medium"), // low | medium | high
    isReview: boolean("is_review").notNull().default(false),
    misconceptionKey: text("misconception_key"),
    missingFact: text("missing_fact"),
    gradedBy: text("graded_by").notNull(), // chat | observer | import
    chatVerdict: text("chat_verdict"), // what the chat said, when the observer re-graded
    note: text("note").notNull().default(""),
    createdAt: created(),
  },
  (t) => [index("checks_session").on(t.sessionId)],
);

export const modelCalls = pgTable("model_calls", {
  id: id(),
  userId: userId(),
  sessionId: uuid("session_id"),
  role: text("role").notNull(), // observer | architect | summariser | guide
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  cacheReadTokens: integer("cache_read_tokens").notNull().default(0),
  cacheWriteTokens: integer("cache_write_tokens").notNull().default(0),
  costUsd: doublePrecision("cost_usd").notNull(),
  createdAt: created(),
});

export const curriculumChanges = pgTable("curriculum_changes", {
  id: id(),
  userId: userId(),
  subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "cascade" }),
  by: text("by").notNull(), // claude | you | import
  change: jsonb("change").$type<Record<string, unknown>>().notNull(),
  createdAt: created(),
});

// Sign-in (D31). Passkeys belong to a user; login sessions hold only a hash of the cookie token.
export const passkeys = pgTable("passkeys", {
  id: id(),
  userId: userId(),
  credentialId: text("credential_id").notNull().unique(),
  publicKey: text("public_key").notNull(), // base64url
  counter: integer("counter").notNull().default(0),
  transports: jsonb("transports").$type<string[]>().notNull().default([]),
  label: text("label").notNull().default(""),
  createdAt: created(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
});

export const loginSessions = pgTable("login_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: userId(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
});

// One-use WebAuthn challenges, and (purpose "setup_fail") the failed /setup tries behind the throttle.
export const authChallenges = pgTable("auth_challenges", {
  id: id(),
  challenge: text("challenge").notNull(),
  purpose: text("purpose").notNull(), // register | login | setup_fail
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
});

// The saved conversation (D32). One row per model message; `content` is the API's content blocks.
export const turns = pgTable(
  "turns",
  {
    id: id(),
    userId: userId(),
    sessionId: uuid("session_id").notNull().references(() => sessions.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    role: text("role").notNull(), // user | assistant
    content: jsonb("content").$type<unknown[]>().notNull(),
    status: text("status").notNull().default("complete"), // complete | streaming | failed
    clientId: text("client_id"), // the browser's id for a typed message; makes a repeat harmless
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("turns_session_seq").on(t.sessionId, t.seq),
    uniqueIndex("turns_session_client").on(t.sessionId, t.clientId),
    // One reply in flight per session: a second writer's insert conflicts instead of interleaving.
    uniqueIndex("turns_one_streaming").on(t.sessionId).where(sql`${t.status} = 'streaming'`),
  ],
);

// A graded answer is recorded once per user turn however often the reply is retried.
export const toolRuns = pgTable(
  "tool_runs",
  {
    id: id(),
    sessionId: uuid("session_id").notNull().references(() => sessions.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    createdAt: created(),
  },
  (t) => [uniqueIndex("tool_runs_session_key").on(t.sessionId, t.key)],
);
