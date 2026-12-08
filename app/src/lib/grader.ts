// The observer: a second model that only judges. It sees the question, the
// answer and a few turns of context, not the rapport of the conversation.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { logCall } from "./cost";

const MODEL = "claude-opus-5-5";

const Verdict = z.object({
  verdict: z.enum(["right", "partial", "wrong"]),
  prompted: z.boolean(),
  confidence: z.enum(["low", "medium", "high"]),
  misconception: z.string().nullable(),
  missing_fact: z.string().nullable(),
  note: z.string(),
});
export type ObserverVerdict = z.infer<typeof Verdict>;

const SYSTEM = `You grade one answer from a learner in a tutoring session. You do not teach.

Judge strictly against the skill's can-do sentence and the level the question probes:
- right: correct and complete for that level, in the learner's own words.
- partial: on the right track but missing a key part, or right with a wrong reason.
- wrong: incorrect, or a restatement of what the tutor said without understanding.
prompted: true if the tutor stated the answer, or a strong hint toward it, in the last 3 turns.
confidence: infer it from hedging, speed of commitment and how they defend it; never ask.
misconception: if the answer shows a wrong idea, state it in one short sentence; else null.
If it matches one of the known misconceptions, copy that text exactly.
missing_fact: if the answer is wrong because the learner was never told a fact (a name,
a setting, a number) rather than because of faulty reasoning, name the fact; else null.
note: one plain sentence a tutor could use next.`;

let client: Anthropic | null = null;

export async function observe(
  input: {
    skill: string;
    canDo: string;
    probesLevel: number;
    question: string;
    answer: string;
    recentTurns?: string;
    knownMisconceptions: string[];
  },
  log: { userId: string; sessionId: string | null },
): Promise<ObserverVerdict | null> {
  client ??= new Anthropic();
  const prompt = [
    `Skill: ${input.skill}`,
    `Can do: ${input.canDo || "(not written yet)"}`,
    `The question probes level ${input.probesLevel} of 5.`,
    input.knownMisconceptions.length ? `Known misconceptions:\n- ${input.knownMisconceptions.join("\n- ")}` : "",
    input.recentTurns ? `Recent turns:\n${input.recentTurns}` : "",
    `Question:\n${input.question}`,
    `Answer:\n${input.answer}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    output_config: { effort: "low", format: betaZodOutputFormat(Verdict) },
    messages: [{ role: "user", content: prompt }],
  });
  await logCall(log.userId, log.sessionId, "observer", response.model, response.usage);
  if (response.stop_reason === "refusal") return null; // keep the chat's verdict
  return response.parsed_output ?? null;
}
