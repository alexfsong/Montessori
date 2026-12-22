// Did it stick? Delayed re-tests (D29). Pure: the levels are replayed from the checks,
// so nothing is stored for this and no schema changes.
import { applyLevel, type Verdict } from "./rules";

export interface CheckRow {
  skillId: string;
  createdAt: Date;
  verdict: Verdict;
  probesLevel: number;
  prompted: boolean;
  isReview: boolean;
}

export interface SkillRow {
  id: string;
  target: number;
}

export interface Window {
  label: "week" | "month";
  fromDays: number; // the re-test counts from this many days after the target was reached
  toDays: number; // ...and before this many
}

export const WINDOWS: Window[] = [
  { label: "week", fromDays: 7, toDays: 30 },
  { label: "month", fromDays: 30, toDays: Infinity },
];

export interface WindowResult {
  due: number; // skills whose window has opened
  tested: number; // of those, re-tested in the window
  held: number; // of those, answered right without a hint
}

export type RetestReport = Record<Window["label"], WindowResult> & { reachedTarget: number };

const DAY = 86_400_000;

// When did this skill first reach its target level? Replays the checks in order.
export function reachedTargetAt(target: number, checks: CheckRow[]): Date | null {
  let s = { level: 0, pendingCorrect: 0, pendingUnprompted: false, lapses: 0 };
  for (const c of [...checks].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    s = applyLevel(s, c);
    if (s.level >= target) return c.createdAt;
  }
  return null;
}

// A subskill is "held" at a window when the first review check inside it was right and
// unprompted. Partial or wrong is not held. A window with no review yet is "not tested";
// before it opens it is not counted at all.
export function retestReport(skills: SkillRow[], checks: CheckRow[], now = new Date()): RetestReport {
  const report: RetestReport = {
    reachedTarget: 0,
    week: { due: 0, tested: 0, held: 0 },
    month: { due: 0, tested: 0, held: 0 },
  };
  for (const skill of skills) {
    const mine = checks.filter((c) => c.skillId === skill.id);
    const at = reachedTargetAt(skill.target, mine);
    if (!at) continue;
    report.reachedTarget += 1;
    for (const w of WINDOWS) {
      const opens = at.getTime() + w.fromDays * DAY;
      if (now.getTime() < opens) continue;
      const r = report[w.label];
      r.due += 1;
      const first = mine
        .filter((c) => c.isReview && c.createdAt.getTime() >= opens && c.createdAt.getTime() < at.getTime() + w.toDays * DAY)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
      if (!first) continue;
      r.tested += 1;
      if (first.verdict === "right" && !first.prompted) r.held += 1;
    }
  }
  return report;
}

export function formatReport(title: string, r: RetestReport): string {
  const line = (name: string, w: WindowResult) =>
    `  ${name}: ${w.due} due, ${w.tested} re-tested, ${w.held} held`;
  return [`${title} (${r.reachedTarget} at target)`, line("1 week", r.week), line("1 month", r.month)].join("\n");
}
