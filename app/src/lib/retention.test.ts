import { test } from "node:test";
import assert from "node:assert/strict";
import { retestReport, type CheckRow } from "./retention";

const T0 = new Date("2026-01-01T00:00:00Z");
const at = (days: number) => new Date(T0.getTime() + days * 86_400_000);
const skill = [{ id: "a", target: 1 }];
const right = (days: number, over: Partial<CheckRow> = {}): CheckRow => ({
  skillId: "a", createdAt: at(days), verdict: "right", probesLevel: 1, prompted: false, isReview: false, ...over,
});
// Two right checks, one unprompted, reach level 1 on day 0.
const reach = [right(0), right(0)];
const review = (days: number, over: Partial<CheckRow> = {}) => right(days, { isReview: true, ...over });

test("held: right, unprompted review in the week window", () => {
  const r = retestReport(skill, [...reach, review(8)], at(10));
  assert.deepEqual(r.week, { due: 1, tested: 1, held: 1 });
  assert.deepEqual(r.month, { due: 0, tested: 0, held: 0 });
});

test("not held: wrong, partial or prompted reviews", () => {
  for (const over of [{ verdict: "wrong" }, { verdict: "partial" }, { prompted: true }] as Partial<CheckRow>[]) {
    const r = retestReport(skill, [...reach, review(8, over)], at(10));
    assert.deepEqual(r.week, { due: 1, tested: 1, held: 0 });
  }
});

test("not yet due: nothing counted before the window opens", () => {
  const r = retestReport(skill, [...reach, review(3)], at(6));
  assert.equal(r.reachedTarget, 1);
  assert.deepEqual(r.week, { due: 0, tested: 0, held: 0 });
});

test("due but not re-tested; an early review does not count", () => {
  const r = retestReport(skill, [...reach, review(3)], at(12));
  assert.deepEqual(r.week, { due: 1, tested: 0, held: 0 });
});

test("month window uses the first review at 30+ days", () => {
  const r = retestReport(skill, [...reach, review(9), review(35)], at(40));
  assert.deepEqual(r.week, { due: 1, tested: 1, held: 1 });
  assert.deepEqual(r.month, { due: 1, tested: 1, held: 1 });
});

test("a skill that never reached its target is not counted", () => {
  const r = retestReport(skill, [right(0)], at(60));
  assert.equal(r.reachedTarget, 0);
});
