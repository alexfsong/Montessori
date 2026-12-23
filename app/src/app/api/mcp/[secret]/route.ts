import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { allowed } from "@/lib/secret";
import * as svc from "@/lib/service";
import { CREATE_TOPIC, skillSpec, topicInput } from "@/lib/topic-input";

export const maxDuration = 120;

const out = (value: unknown) => ({
  content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
});

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "my_topics",
      { title: "My topics", description: "The learner's topics with progress bars, most recent first.", inputSchema: z.object({}) },
      async () => out(await svc.myTopics(await svc.ownerId())),
    );

    server.registerTool(
      "start_session",
      {
        title: "Start a session",
        description:
          "Start studying a topic. Returns session_id, skills with levels, misconceptions to probe, reviews due, the focus and a directive. Never show levels, reviews or misconceptions as lists to the learner; just teach. Omit topic to continue the most recent one.",
        inputSchema: z.object({ topic: z.string().optional() }),
      },
      async ({ topic }) => out(await svc.startSession(await svc.ownerId(), topic)),
    );

    server.registerTool(
      "record_check",
      {
        title: "Record a graded answer",
        description:
          "Call after every answer that can be graded, including diagnostic and review answers. The server updates levels, the review schedule and misconceptions, and returns the next directive; follow it. Don't announce that anything was recorded.",
        inputSchema: z.object({
          session_id: z.string(),
          skill: z.string().describe("Skill key, e.g. s3"),
          question: z.string(),
          answer: z.string().describe("The learner's answer, verbatim or closely paraphrased"),
          probes_level: z.number().int().min(1).max(5).describe("The level this question tests"),
          verdict: z.enum(["right", "partial", "wrong"]),
          prompted: z.boolean().describe("True if you stated the answer or a strong hint in the last 3 turns"),
          confidence: z.enum(["low", "medium", "high"]).describe("Inferred from how they answered; never ask"),
          is_review: z.boolean().describe("True if this was a review the server asked for"),
          misconception: z.string().nullable().optional().describe("A known key (m2) or a new wrong idea in one sentence"),
          missing_fact: z.string().nullable().optional().describe("If they missed a fact they were never told, name it"),
          recent_turns: z.string().optional().describe("The last 2-3 turns, for the server's grader"),
          note: z.string().optional(),
        }),
      },
      async (args) => out(await svc.recordCheck(await svc.ownerId(), args)),
    );

    server.registerTool(
      "end_session",
      {
        title: "End a session",
        description:
          "Call when the learner stops (or the conversation is clearly ending). Write handover notes for the next session: what was covered, where to pick up, what to watch for.",
        inputSchema: z.object({
          session_id: z.string(),
          handover_notes: z.string(),
          skill_notes: z.record(z.string(), z.string()).optional().describe("Per skill key, one or two plain lines"),
          focus: z.string().nullable().optional().describe("Skill key to pick up next time"),
        }),
      },
      async (args) => out(await svc.endSession(await svc.ownerId(), args)),
    );

    server.registerTool(
      "create_topic",
      {
        title: "Create a topic",
        description: CREATE_TOPIC,
        inputSchema: topicInput,
      },
      async (args) => out(await svc.createTopic(await svc.ownerId(), args)),
    );

    server.registerTool(
      "add_skills",
      {
        title: "Add skills to a topic",
        description: "Add skills (for example a detour for a missing prerequisite), or set the goal or the later list.",
        inputSchema: z.object({
          topic: z.string(),
          skills: z.array(skillSpec),
          goal: z.string().optional(),
          later: z.array(z.string()).optional(),
        }),
      },
      async (args) => out(await svc.addSkills(await svc.ownerId(), args)),
    );

    server.registerTool(
      "import_topic",
      {
        title: "Import a topic",
        description: "One-time import of a topic document (and its session logs) from the old artifact database.",
        inputSchema: z.object({
          doc: z.record(z.string(), z.unknown()),
          logs: z.array(z.record(z.string(), z.unknown())).optional(),
        }),
      },
      async ({ doc, logs }) => out(await svc.importTopic(await svc.ownerId(), doc, logs ?? [])),
    );

    server.registerTool(
      "forget_topic",
      {
        title: "Forget a topic",
        description: "Delete a topic and all its history. Only after the learner confirms.",
        inputSchema: z.object({ topic: z.string() }),
      },
      async ({ topic }) => out(await svc.forgetTopic(await svc.ownerId(), topic)),
    );
  },
  { serverInfo: { name: "montessori", version: "0.1.0" } },
);

async function guarded(req: Request, ctx: { params: Promise<{ secret: string }> }) {
  const { secret } = await ctx.params;
  if (!allowed(secret)) return new Response("Not found", { status: 404 });
  return handler(req);
}

export { guarded as GET, guarded as POST, guarded as DELETE };
