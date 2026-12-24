// The web app end to end in a real browser (`npm run try`): passkey, Continue, answers, Retry, reload, second device,
// resume, stop. Local Postgres and a scripted model; no real service is touched.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
const CHROME = [process.env.TRY_CHROME, "/opt/pw-browsers/chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
const U = process.env.WEBAUTHN_ORIGIN, SECRET = process.env.MCP_SECRET, OUT = process.env.TRY_OUT;
const sql = (q) => execFileSync("psql", [process.env.DATABASE_URL, "-Atc", q], { encoding: "utf8" }).trim();
const ctl = async (c) => (await fetch(`${process.env.ANTHROPIC_BASE_URL}/ctl`, { method: "POST", body: JSON.stringify(c) })).json();
let bad = 0; const ok = (name, pass, info = "") => { if (!pass) bad++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${info !== "" ? "  [" + info + "]" : ""}`); };
(async () => {
  const br = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] }); const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); p.setDefaultTimeout(9000);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const cdp = await ctx.newCDPSession(p); await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await p.goto(U + "/"); ok("signed out: / goes to /signin", p.url().endsWith("/signin"), p.url());
  await p.goto(U + "/setup"); await p.fill("input[type=password]", "wrong"); await p.click("text=Add passkey"); await p.waitForSelector("text=That did not work"); ok("wrong secret refused", true);
  await p.fill("input[type=password]", SECRET); await p.click("text=Add passkey"); await p.waitForSelector("button:has-text('Continue')"); ok("passkey made, topics shown", true);
  await p.click("text=Sign out"); await p.waitForURL("**/signin"); await p.click("text=Sign in with passkey"); await p.waitForSelector("button:has-text('Continue')"); ok("signed in again with the passkey", true);
  await p.screenshot({ path: OUT + "/topics.png" });
  await p.click("button:has-text('Continue')"); await p.waitForURL("**/session/*");
  const opened = await p.waitForSelector("text=OPENING", { timeout: 6000 }).then(() => true, () => false); ok("new session: tutor opens by itself", opened, (await p.innerText("main")).replace(/\n+/g, " | ").slice(0, 160));
  if (!opened) { await p.reload(); await p.waitForSelector("text=OPENING", { timeout: 6000 }).then(() => ok("  ...opens after a reload", true), () => ok("  ...opens after a reload", false)); }
  const send = async (t) => { await p.fill("textarea", t); await p.click("button:has-text('Send')"); };
  const box = p.locator("textarea"); await box.fill("line one"); await box.press("Shift+Enter"); await box.pressSequentially("line two"); ok("Shift+Enter starts a new line", (await box.inputValue()) === "line one\nline two"); await box.fill("");
  await box.fill("A pod is a group of containers"); await box.press("Enter"); await p.waitForSelector("text=Next question 1"); ok("Enter sends", (await box.inputValue()) === "");
  ok("bold, lists and code are formatted, HTML is not run", await p.evaluate(() => { const l = document.querySelector("[role=log]"); return [...l.querySelectorAll("strong")].some((e) => e.textContent === "Right.") && !l.innerText.includes("**") && !!l.querySelector("li code") && !!l.querySelector("pre") && !l.querySelector("img") && document.title === "Montessori"; })); ok("answer 1 gets a reply; 1 check recorded", sql("select count(*) from checks") === "1", sql("select count(*) from checks"));
  await ctl({ failNext: 1 }); await send("They share a network"); await p.waitForSelector("button:has-text('Retry')"); ok("model fails after recording: Retry shown", true, "checks " + sql("select count(*) from checks"));
  await p.click("button:has-text('Retry')"); await p.waitForSelector("text=Next question 2"); ok("Retry replies and doesn't record twice", sql("select count(*) from checks") === "2", sql("select count(*) from checks"));
  await p.waitForTimeout(1200);
  const lum = (c) => { const [r, g, b] = c.match(/\d+/g).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const scheme of ["dark", "light"]) {
    await p.emulateMedia({ colorScheme: scheme });
    const seen = await p.evaluate(() => [".mine", ".md", ".md pre", ".md code", ".composer textarea", ".composer .primary", ".bar .quiet"].map((s) => { const e = document.querySelector(s); let b = e; while (getComputedStyle(b).backgroundColor === "rgba(0, 0, 0, 0)") b = b.parentElement; return [s, getComputedStyle(e).color, getComputedStyle(b).backgroundColor]; }));
    const low = seen.map(([s, a, b]) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return [s, (x + 0.05) / (y + 0.05)]; }).filter(([, r]) => r < 4.5);
    ok(`${scheme} mode: all text is readable`, !low.length, low.map(([s, r]) => `${s} ${r.toFixed(1)}`).join());
    await p.screenshot({ path: `${OUT}/chat-${scheme}.png` });
  }
  ok("the answer box stays in view, and nothing scrolls sideways", await p.evaluate(() => { const r = document.querySelector(".composer").getBoundingClientRect(); return document.documentElement.scrollHeight > innerHeight && r.bottom <= innerHeight + 1 && r.top > innerHeight / 2 && document.documentElement.scrollWidth <= innerWidth; }));
  const before = await p.innerText("[role=log]"); await p.screenshot({ path: OUT + "/chat.png", fullPage: true });
  await p.reload(); await p.waitForSelector("text=Next question 2"); ok("reload shows the same conversation", (await p.innerText("[role=log]")).trim() === before.trim());
  const c2 = await br.newContext({ storageState: await ctx.storageState() }); const p2 = await c2.newPage(); await p2.goto(p.url()); ok("second device shows it too", await p2.waitForSelector("text=Next question 2").then(() => true, () => false));
  const id1 = p.url().split("/").pop();
  ok("notes checkpointed", sql("select notes from subjects").includes("HANDOVER-MARK"), sql("select level,note from skill_state order by level desc limit 1"));
  const mcp = await fetch(`${U}/api/mcp/${SECRET}`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "my_topics", arguments: {} } }) }); const mt = await mcp.text(); ok("chat connector's my_topics works", mcp.status === 200 && /Kubernetes/.test(mt), mt.slice(0, 220).replace(/\n/g, " "));
  const api = (path, o = {}) => ctx.request.fetch(U + path, { method: "POST", headers: { origin: U, "content-type": "application/json" }, data: { slug: "kubernetes" }, ...o });
  let r = await (await api("/api/sessions")).json(); ok("Continue within 12 h resumes", r.sessionId === id1 && r.resumed === true);
  sql(`update turns set created_at = created_at - interval '13 hours' where session_id='${id1}'`);
  r = await (await api("/api/sessions")).json(); ok("after 12 h: a new session", r.sessionId !== id1 && sql(`select ended_at is not null from sessions where id='${id1}'`) === "t");
  await p.goto(`${U}/session/${r.sessionId}`); const op2 = await p.waitForSelector("text=OPENING", { timeout: 6000 }).then(() => true, () => false);
  const calls = await ctl({}); const g = calls.filter((c) => c.kind === "guide").at(-1); ok("new session starts from the handover notes", op2 && g.sys.includes("HANDOVER-MARK"));
  await p.click("text=Stop for today"); await p.waitForSelector("button:has-text('Continue')"); ok("Stop ends it", sql(`select ended_at is not null from sessions where id='${r.sessionId}'`) === "t");
  await Promise.all([1, 2, 3].map(async () => (await (await api("/api/sessions")).json()).sessionId)); ok("3 Continues at once give 1 open session", sql("select count(*) from sessions where ended_at is null and via='app'") === "1", "open: " + sql("select count(*) from sessions where ended_at is null and via='app'"));
  const s0 = await fetch(U + "/api/sessions", { method: "POST", headers: { origin: U }, body: "{}" }); const s1 = await api("/api/sessions", { headers: { origin: "https://evil.example" } }); const s2 = await fetch(`${U}/api/sessions/${id1}`);
  ok("no login: 401, wrong origin: 403", s0.status === 401 && s1.status() === 403 && s2.status === 401, [s0.status, s1.status(), s2.status].join());
  // New topic: described, left halfway, picked up again, created once even if the reply dies, then learned.
  const one = (q) => sql(q), last = () => p.url().split("/").pop();
  await p.goto(U + "/"); await p.click("button:has-text('New topic')"); await p.fill("textarea", "Kubernetes networking, to debug my cluster"); ok("the page fits a phone", await p.evaluate(() => [...document.querySelectorAll("main, main textarea, main .card")].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }))); await p.screenshot({ path: OUT + "/new-topic.png" }); await p.click("button:has-text('Start')");
  await p.waitForSelector("text=DIAGNOSTIC"); ok("New topic: the tutor asks what you know", (await p.innerText("main")).includes("to debug my cluster")); const nid = last();
  await p.click("text=Stop for today"); await p.waitForSelector("text=New topic: “Kubernetes networking"); ok("left halfway: it waits in the list, and the form is closed again", !(await p.locator("textarea:visible").count())); for (const c of ["dark", "light"]) { await p.emulateMedia({ colorScheme: c }); await p.screenshot({ path: `${OUT}/unfinished-${c}.png` }); }
  await p.click("li:has-text('New topic:') button:has-text('Continue')"); await p.waitForSelector("text=DIAGNOSTIC"); ok("Continue goes back to the same conversation", last() === nid);
  await send("I set up one cluster"); await p.waitForSelector("text=PLAN:"); ok("the scope is shown before any topic exists", one("select count(*) from subjects where slug='kubernetes-networking'") === "0");
  await ctl({ failNext: 1 }); await send("Narrower: leave out ingress"); await p.waitForSelector("button:has-text('Retry')");
  one(`delete from turns where session_id='${nid}' and seq > 5`); // as if the server died right after creating the topic
  await p.reload(); await p.waitForSelector("text=Next question"); ok("created once, though the model asked twice", one("select count(*) from subjects where slug='kubernetes-networking'") === "1", one("select count(*) from subjects") + " topics");
  ok("the session now belongs to the topic", one(`select b.slug from sessions s join subjects b on b.id=s.subject_id where s.id='${nid}'`) === "kubernetes-networking", one("select key||':'||level from skill_state t join skills k on k.id=t.skill_id join subjects b on b.id=k.subject_id where b.slug='kubernetes-networking' order by key").replace("\n", " "));
  const n0 = one("select count(*) from checks"); const q0 = await p.locator("p:has-text('Next question')").count(); await send("Every pod has its own IP"); await p.locator("p:has-text('Next question')").nth(q0).waitFor();
  ok("answers count toward the new topic", +one("select count(*) from checks") === +n0 + 1 && one("select b.slug from checks c join subjects b on b.id=c.subject_id order by c.created_at desc limit 1") === "kubernetes-networking");
  ok("only a new-topic session is offered create_topic", (await ctl({})).filter((c) => c.kind !== "summariser").every((c) => c.tools.includes("create_topic") === (c.sys.includes("There is no topic yet") || JSON.stringify(c.sys).includes(nid))));
  await p.click("text=Stop for today"); await p.waitForSelector("li:has-text('Kubernetes networking')"); ok("both topics listed, nothing unfinished", (await p.locator("li.card:visible").count()) === 2 && !(await p.innerText("main")).includes("New topic:"));
  await p.click("button:has-text('New topic')"); await p.fill("textarea", "oops"); await p.click("button:has-text('Start')"); await p.waitForSelector("text=DIAGNOSTIC"); await p.click("text=Stop for today"); await p.click("button:has-text('Remove')"); await p.waitForFunction(() => !document.body.innerText.includes("oops")); ok("an unwanted one can be removed", true);
  ok("no page errors", !errs.length, errs.join("; ")); await br.close(); console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("STOPPED", e.message.slice(0, 600)); process.exit(1); });
