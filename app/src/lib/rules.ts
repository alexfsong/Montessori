// The books, kept in code: levels, review scheduling, misconceptions.
// Pure functions, so the rules can be tested and history recomputed.
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from "ts-fsrs";

export type Verdict = "right" | "partial" | "wrong";
export type Confidence = "low" | "medium" | "high";

export interface LevelState {
  level: number;
  pendingCorrect: number;
  pendingUnprompted: boolean;
  lapses: number;
}

export interface CheckInput {
  verdict: Verdict;
  probesLevel: number;
  prompted: boolean;
  isReview: boolean;
}

// A level goes up after two correct checks that probe above it, at least one
// unprompted. A failed review costs a level. 5/5 needs a check that probes 5,
// which the tutor only asks after the learner has explained it to a real person.
export function applyLevel(s: LevelState, c: CheckInput): LevelState & { changed: number } {
  const next = { ...s, changed: 0 };
  if (c.verdict === "right" && c.probesLevel > s.level) {
    next.pendingCorrect += 1;
    next.pendingUnprompted ||= !c.prompted;
    if (next.pendingCorrect >= 2 && next.pendingUnprompted) {
      next.level = Math.min(s.level + 1, c.probesLevel, 5);
      next.changed = next.level - s.level;
      next.pendingCorrect = 0;
      next.pendingUnprompted = false;
    }
  } else if (c.verdict === "wrong" && c.isReview && s.level > 0) {
    next.level = s.level - 1;
    next.changed = -1;
    next.lapses += 1;
    next.pendingCorrect = 0;
    next.pendingUnprompted = false;
  }
  return next;
}

const scheduler = fsrs({ enable_fuzz: true });

export function grade(verdict: Verdict, confidence: Confidence): Grade {
  if (verdict === "wrong") return Rating.Again;
  if (verdict === "partial") return Rating.Hard;
  return confidence === "high" ? Rating.Easy : Rating.Good;
}

export function nextCard(stored: Record<string, unknown> | null, g: Grade, now = new Date()): Card {
  const card = stored ? reviveCard(stored) : createEmptyCard(now);
  // Never review "before" the last review (clock skew, seeded cards).
  const at = card.last_review && card.last_review > now ? card.last_review : now;
  return scheduler.next(card, at, g).card;
}

export function reviveCard(stored: Record<string, unknown>): Card {
  const c = stored as unknown as Card;
  return {
    ...c,
    due: new Date(c.due),
    last_review: c.last_review ? new Date(c.last_review) : undefined,
  };
}

// Seed a schedule for a skill placed at a level without review history:
// higher levels start with longer gaps.
export function seedCard(level: number, now = new Date()): Card {
  let card = createEmptyCard(now);
  for (let i = 0; i < Math.max(1, level); i++) card = scheduler.next(card, now, Rating.Good).card;
  return card;
}

export const day = (d: Date) => d.toISOString().slice(0, 10);

// A misconception is "open" once seen twice (or in two skills), and resolved
// after two correct unprompted checks aimed at it on different days.
export function misconceptionStatus(seen: number, skillCount: number, goodDays: string[]): string {
  if (new Set(goodDays).size >= 2) return "resolved";
  return seen >= 2 || skillCount >= 2 ? "open" : "watch";
}

/** How far along a topic is, from 0 to 1. */
export const progress = (levels: number[]) => (levels.length ? levels.reduce((a, b) => a + b, 0) / (5 * levels.length) : 0);

export function bar(levels: number[], width = 20): string {
  const pct = progress(levels);
  const full = Math.round(pct * width);
  return `${"█".repeat(full)}${"░".repeat(width - full)}  ${Math.floor(pct * 100)}%`;
}

export function ago(d: Date, now = new Date()): string {
  const days = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return `${Math.floor(days / 7)} weeks ago`;
}

export function menuLine(t: { title: string; levels: number[]; updatedAt: Date }, now = new Date()): string {
  return `${t.title.padEnd(26).slice(0, 26)}  ${bar(t.levels)}   ${ago(t.updatedAt, now)}`;
}

export function menuText(topics: { title: string; levels: number[]; updatedAt: Date }[], now = new Date()): string {
  if (!topics.length) return "No topics yet.";
  return [
    "Show this menu to the learner in a code block, then ask: \"Which one, or what would you like to learn instead?\"",
    "",
    ...topics.map((t) => menuLine(t, now)),
  ].join("\n");
}
