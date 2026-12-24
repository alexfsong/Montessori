// Stands in for the Claude API in `npm run try`: scripted replies, one graded check per answer. POST /ctl sets failures
// and returns the calls seen so far.
import http from "node:http";
const calls = []; let failNext = 0, delay = 150, n = 0;
http.createServer((q, s) => {
  let b = ""; q.on("data", (c) => (b += c)); q.on("end", async () => {
    if (q.url === "/ctl") { const c = JSON.parse(b); if ("failNext" in c) failNext = c.failNext; if ("delay" in c) delay = c.delay; s.end(JSON.stringify(calls)); return; }
    const r = JSON.parse(b); const sys = r.system.map((x) => x.text).join("\n");
    const last = r.messages.at(-1); const blocks = typeof last.content === "string" ? [{ type: "text", text: last.content }] : last.content;
    const kind = sys.includes("You keep a tutoring session's notes") ? "summariser" : blocks.some((x) => x.type === "tool_result") ? "after-tool" : "guide";
    calls.push({ kind, sys, messages: r.messages, tool_choice: r.tool_choice, tools: (r.tools ?? []).map((x) => x.name) });
    await new Promise((f) => setTimeout(f, delay));
    if (kind === "after-tool" && failNext > 0) { failNext--; s.writeHead(400, { "content-type": "application/json" }); s.end('{"type":"error","error":{"type":"invalid_request_error","message":"fake failure"}}'); return; }
    const t = blocks.filter((x) => x.type === "text").map((x) => x.text).join(" ");
    let content, stop = "end_turn";
    if (kind === "summariser") content = [{ type: "text", text: JSON.stringify({ context_summary: "Covered pods.", handover_notes: "HANDOVER-MARK pick up at services", skill_notes: { s1: "SKILLNOTE-MARK solid" }, focus: "s2" }) }];
    else if (kind === "after-tool") content = [{ type: "text", text: `**Right.** Two ideas to keep:\n\n- a pod shares *one* IP\n- run \`kubectl get pods\` to see it\n\n\`\`\`\nTopic: Kubernetes                       overall: ██████░░░░ 58%\nPods                  [████████░░]  4/5  * independent\n\`\`\`\n\n<img src=x onerror="document.title='pwned'">\n\nNext question ${++n}: how does a service find its pods?` }];
    else if (sys.includes("There is no topic yet")) {
      const typed = r.messages.filter((m) => m.role === "user" && m.content.some((x) => x.type === "text")).length;
      if (typed === 1) content = [{ type: "text", text: "DIAGNOSTIC: what have you tried so far?" }];
      else if (typed === 2) content = [{ type: "text", text: "PLAN: pod IPs, DNS, ingress. Narrower, wider, or good to go?" }];
      else { stop = "tool_use"; content = [{ type: "tool_use", id: `toolu_${Date.now()}`, name: "create_topic", input: { title: "Kubernetes networking", goal: "debug my own cluster", skills: [{ key: "s1", name: "Pod IPs", level: 1 }, { key: "s2", name: "DNS", needs: ["s1"] }] } }]; }
    }
    else if (t.includes("just opened")) content = [{ type: "text", text: "OPENING: what is a pod, in your own words?" }];
    else { stop = "tool_use"; content = [{ type: "tool_use", id: `toolu_${Date.now()}`, name: "record_check", input: { skill: "s1", question: "What is a pod?", answer: t, probes_level: 2, verdict: "right", prompted: false, confidence: "high", is_review: false } }]; }
    s.setHeader("content-type", "application/json");
    s.end(JSON.stringify({ id: "msg_x", type: "message", role: "assistant", model: r.model, content, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } }));
  });
}).listen(Number(process.env.TRY_MODEL_PORT), "127.0.0.1");
