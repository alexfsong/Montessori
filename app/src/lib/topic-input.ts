// What a new topic looks like: one shape for the chat connector's create_topic and the web app's.
import { z } from "zod";

export const skillSpec = z.object({
  key: z.string().describe("Stable id within the topic: s1, s2, ..."),
  name: z.string(),
  kind: z.enum(["fact", "pattern", "principle", "mixed"]).optional(),
  can_do: z.string().optional().describe("One sentence: what the learner can do at 4/5"),
  level: z.number().int().min(0).max(5).optional().describe("Placement from the diagnostic"),
  target: z.number().int().min(1).max(5).optional(),
  needs: z.array(z.string()).optional().describe("Keys of prerequisite skills"),
});

export const CREATE_TOPIC =
  "Create a new topic after the diagnostic: 4-8 skills with placement levels, optionally grouped into units, plus anything too big for now in later.";

export const topicInput = z.object({
  title: z.string(),
  goal: z.string().optional(),
  skills: z.array(skillSpec).min(1),
  units: z.array(z.object({ title: z.string(), skills: z.array(z.string()) })).optional(),
  later: z.array(z.string()).optional(),
  focus: z.string().optional(),
});
export type TopicInput = z.infer<typeof topicInput>;

/** The model's input, checked: the topic, or what to fix in one line. */
export function parseTopic(input: unknown): { topic: TopicInput } | { error: string } {
  const r = topicInput.safeParse(input);
  if (!r.success) return { error: "Not created: " + r.error.issues.slice(0, 3).map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ") };
  if (!r.data.title.trim()) return { error: "Not created: title is empty." };
  const keys = r.data.skills.map((s) => s.key);
  if (new Set(keys).size !== keys.length) return { error: "Not created: every skill needs its own key." };
  return { topic: r.data };
}
