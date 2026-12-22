import { test } from "node:test";
import assert from "node:assert/strict";
import { Rating } from "ts-fsrs";
import {
  applyLevel,
  grade,
  misconceptionStatus,
  nextCard,
  type CheckInput,
  type LevelState,
} from "./rules";

const start: LevelState = { level: 1, pendingCorrect: 0, pendingUnprompted: false, lapses: 0 };
const right = (o: Partial<CheckInput> = {}): CheckInput => ({
  verdict: "right",
  probesLevel: 2,
  prompted: false,
  isReview: false,
  ...o,
});

// ---- Level rule (AC2) ----

test("level: one correct check is not enough", () => {
  const r = applyLevel(start, right());
  assert.equal(r.level, 1);
  assert.equal(r.changed, 0);
  assert.equal(r.pendingCorrect, 1);
});

test("level: two correct checks with one unprompted go up a level", () => {
  const a = applyLevel(start, right({ prompted: true }));
  const b = applyLevel(a, right({ prompted: false }));
  assert.equal(b.level, 2);
  assert.equal(b.changed, 1);
  assert.equal(b.pendingCorrect, 0);
  assert.equal(b.pendingUnprompted, false);
});

test("level: the unprompted check may come first", () => {
  const a = applyLevel(start, right({ prompted: false }));
  const b = applyLevel(a, right({ prompted: true }));
  assert.equal(b.level, 2);
});

test("level: two prompted checks do not go up, a later unprompted one does", () => {
  const a = applyLevel(start, right({ prompted: true }));
  const b = applyLevel(a, right({ prompted: true }));
  assert.equal(b.level, 1);
  assert.equal(b.pendingCorrect, 2);
  const c = applyLevel(b, right({ prompted: false }));
  assert.equal(c.level, 2);
});

test("level: partial and wrong checks never raise it", () => {
  for (const verdict of ["partial", "wrong"] as const) {
    let s = start;
    for (let i = 0; i < 4; i++) s = applyLevel(s, right({ verdict }));
    assert.equal(s.level, 1);
    assert.equal(s.pendingCorrect, 0);
  }
});

test("level: a check that does not probe above the level does not count", () => {
  let s = start;
  for (let i = 0; i < 3; i++) s = applyLevel(s, right({ probesLevel: 1 }));
  assert.equal(s.level, 1);
  assert.equal(s.pendingCorrect, 0);
});

test("level: rises one at a time, even if the checks probe higher", () => {
  const a = applyLevel(start, right({ probesLevel: 4 }));
  const b = applyLevel(a, right({ probesLevel: 4 }));
  assert.equal(b.level, 2);
});

test("level: never above 5", () => {
  const top: LevelState = { ...start, level: 5 };
  const r = applyLevel(applyLevel(top, right({ probesLevel: 6 })), right({ probesLevel: 6 }));
  assert.equal(r.level, 5);
});

// ---- Review rule (AC3) ----

test("review: a failed review lowers the level and counts a lapse", () => {
  const s: LevelState = { level: 3, pendingCorrect: 1, pendingUnprompted: true, lapses: 0 };
  const r = applyLevel(s, { verdict: "wrong", probesLevel: 3, prompted: false, isReview: true });
  assert.equal(r.level, 2);
  assert.equal(r.changed, -1);
  assert.equal(r.lapses, 1);
  assert.equal(r.pendingCorrect, 0);
  assert.equal(r.pendingUnprompted, false);
});

test("review: a wrong answer outside a review does not lower the level", () => {
  const s: LevelState = { ...start, level: 3 };
  const r = applyLevel(s, { verdict: "wrong", probesLevel: 3, prompted: false, isReview: false });
  assert.equal(r.level, 3);
  assert.equal(r.changed, 0);
});

test("review: level never drops below 0", () => {
  const s: LevelState = { ...start, level: 0 };
  const r = applyLevel(s, { verdict: "wrong", probesLevel: 1, prompted: false, isReview: true });
  assert.equal(r.level, 0);
  assert.equal(r.lapses, 0);
});

test("review: grade maps verdict and confidence", () => {
  assert.equal(grade("wrong", "high"), Rating.Again);
  assert.equal(grade("partial", "high"), Rating.Hard);
  assert.equal(grade("right", "medium"), Rating.Good);
  assert.equal(grade("right", "high"), Rating.Easy);
});

// Fuzz only touches long review-state intervals; after one Good the card is still
// learning, so a pass is due ~a day out and a fail ~a minute out. Not flaky.
test("review: a passed review is due later than a failed one (FSRS)", () => {
  const now = new Date("2026-01-01T09:00:00Z");
  const seeded = nextCard(null, grade("right", "medium"), now);
  const later = new Date(seeded.due.getTime());
  // Round-trip through JSON, as the database stores it.
  const stored = JSON.parse(JSON.stringify(seeded));
  const passed = nextCard(stored, grade("right", "medium"), later);
  const failed = nextCard(stored, grade("wrong", "medium"), later);
  assert.ok(passed.due.getTime() > failed.due.getTime());
  assert.ok(failed.due.getTime() > later.getTime());
});

// ---- Misconceptions (AC4) ----

test("misconception: seen once in one skill is only watched", () => {
  assert.equal(misconceptionStatus(1, 1, []), "watch");
});

test("misconception: open after the same idea twice", () => {
  assert.equal(misconceptionStatus(2, 1, []), "open");
});

test("misconception: open when seen in two subskills", () => {
  assert.equal(misconceptionStatus(1, 2, []), "open");
});

test("misconception: one correct day does not resolve it", () => {
  assert.equal(misconceptionStatus(2, 1, ["2026-01-02"]), "open");
});

test("misconception: two correct checks on the same day do not resolve it", () => {
  assert.equal(misconceptionStatus(2, 1, ["2026-01-02", "2026-01-02"]), "open");
});

test("misconception: resolved after correct checks on two different days", () => {
  assert.equal(misconceptionStatus(2, 1, ["2026-01-02", "2026-01-05"]), "resolved");
});

test("topicList returns the same topics, levels and order as myTopics", async () => {
  const { menuText, menuLine } = await import("./rules");
  const now = new Date("2026-01-10T00:00:00Z");
  const topics = [
    { slug: "a", title: "Alpha", levels: [5, 3], updatedAt: new Date("2026-01-09T00:00:00Z") },
    { slug: "b", title: "Beta", levels: [0], updatedAt: new Date("2025-12-01T00:00:00Z") },
  ];
  const lines = menuText(topics, now).split("\n").slice(2);
  assert.deepEqual(lines, topics.map((t) => menuLine(t, now)));
  assert.equal(menuText([], now), "No topics yet.");
  assert.match(lines[0], /^Alpha\s+█+░*\s+80%\s+yesterday$/);
});
