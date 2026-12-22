// The real model client behind tutor.ts: the guide and the summariser, on the owner's ANTHROPIC_API_KEY.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { CREATE_TOPIC, topicInput } from "./topic-input";
import { MODEL, type ModelClient, type ModelReply, type ModelRequest } from "./tutor";

const TOOLS = [
  {
    name: "record_check",
    description:
      "Call after every answer that can be graded, including diagnostic and review answers. The server updates levels, the review schedule and misconceptions, and returns the next directive; follow it. Don't announce that anything was recorded.",
    input_schema: {
      type: "object",
      properties: {
        skill: { type: "string", description: "Skill key, e.g. s3" },
        question: { type: "string" },
        answer: { type: "string", description: "The learner's answer, verbatim or closely paraphrased" },
        probes_level: { type: "integer", minimum: 1, maximum: 5, description: "The level this question tests" },
        verdict: { type: "string", enum: ["right", "partial", "wrong"] },
        prompted: { type: "boolean", description: "True if you stated the answer or a strong hint in the last 3 turns" },
        confidence: { type: "string", enum: ["low", "medium", "high"], description: "Inferred from how they answered; never ask" },
        is_review: { type: "boolean", description: "True if this was a review the server asked for" },
        misconception: { type: ["string", "null"], description: "A known key (m2) or a new wrong idea in one sentence" },
        missing_fact: { type: ["string", "null"], description: "If they missed a fact they were never told, name it" },
        recent_turns: { type: "string", description: "The last 2-3 turns, for the server's grader" },
        note: { type: "string" },
      },
      required: ["skill", "question", "answer", "probes_level", "verdict", "prompted", "confidence", "is_review"],
    },
  },
  {
    name: "end_session",
    description: "Call when the learner stops. Write handover notes for the next session: what was covered, where to pick up, what to watch for.",
    input_schema: {
      type: "object",
      properties: {
        handover_notes: { type: "string" },
        skill_notes: { type: "object", additionalProperties: { type: "string" } },
        focus: { type: ["string", "null"] },
      },
      required: ["handover_notes"],
    },
  },
];

const CREATE = { name: "create_topic", description: `${CREATE_TOPIC} Only after the learner has agreed to the scope. Also starts the session on it.`, input_schema: z.toJSONSchema(topicInput) };

let sdk: Anthropic | null = null;

export const anthropicClient: ModelClient = {
  async create(req: ModelRequest): Promise<ModelReply> {
    sdk ??= new Anthropic();
    const r = await sdk.beta.messages.create({
      model: MODEL,
      max_tokens: req.maxTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: req.system.map((s) => ({ type: "text" as const, text: s.text, ...(s.cache ? { cache_control: { type: "ephemeral" as const } } : {}) })),
      output_config: { effort: req.role === "summariser" ? "low" : "medium" },
      messages: req.messages as never,
      ...(req.tools ? { tools: (req.intake ? [CREATE, ...TOOLS] : TOOLS) as never, ...(req.noTools ? { tool_choice: { type: "none" as const } } : {}) } : {}),
    });
    return { content: r.content as never, stop_reason: r.stop_reason, model: r.model, usage: r.usage };
  },
};
