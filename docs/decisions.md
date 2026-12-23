# Decisions

Newest last. Each entry says what was decided and why. To reverse one, add a new
entry that supersedes it rather than editing the old one.

## D1. Build on Jane Street's `socratic-tutor`, not from scratch
*2026-12-06*

In a pilot, the upstream skill kept a learner focused for a full day on Kubernetes
(about 5–6 active hours, levels 11/40 → 20/40). Its core rules all have research
behind them (see `research.md`). We keep its text and voice and add to it.

## D2. Simplicity first: the learner sees a conversation
*2026-12-06*

The upstream skill worked partly because it is simple. Every addition has to run out
of sight or be off by default. The visible surface is the conversation, the skill map
when a level changes, and the upstream commands.

## D3. Confidence is inferred, never asked
*2026-12-06*

A confidence rating on every answer is an aside every turn. Learners already hedge
("not super confident", "I think…"), so the tutor records that silently. Explicit
ratings are an opt-in setting.

## D4. No citations by default
*2026-12-06*

Citations on everything are noise. The tutor cites a source only when asked, or when
it is unsure of a claim it is teaching.

## D5. Reviews look like ordinary questions
*2026-12-06*

Due reviews are mixed into the session without being announced. The learner should
not have to understand spacing or interleaving; the planner handles them.

## D6. Teaching method depends on the kind of knowledge
*2026-12-06*

Socratic questioning about lookup facts felt pedantic in the pilot. Following the
Knowledge-Learning-Instruction framework (Koedinger et al. 2012):
- facts: tell them, then review them later
- patterns and categories: varied examples and contrasting cases
- principles: Socratic dialogue

## D7. Beginner mode at levels 0–1
*2026-12-06*

You can't draw out knowledge that isn't there (the expertise reversal effect). At
levels 0–1 the tutor uses a short worked example plus an "explain this step" prompt,
and switches to questioning from level 2.

## D8. Level 5 means explaining it to a real person
*2026-12-06*

The level-5 test is no longer an LLM-generated scenario. At 4/5 the learner gets a
short brief and goes to explain the subskill to someone real. They bring back
whatever the person asked that they couldn't answer, and those questions become
review items. This spreads the learning and gives a real test.

## D9. Levels follow written rules applied to logged evidence
*2026-12-06*

The pilot tutor inflated its own percentages. Every graded check is logged with its
verdict, whether it was prompted, and the inferred confidence. Levels change only by
the written rule in the skill. A separate grader model is future work (see
`future-work.md`).

## D10. Run inside Claude, with an artifact as the database and dashboard
*2026-12-06*

Option A over a standalone web app. The conversation stays in Claude's chat, where
the pilot worked. One artifact holds the learner model in its database and shows it
as a dashboard. There is no API key, hosting, or chat UI to build, so all UI effort
goes into the dashboard. Revisit if Claude's interface turns out to be the limit.

## D11. Learner data lives in the artifact, not the repo
*2026-12-06*

The repo holds the skill, the page source, specs and decisions. Learner data stays
in the artifact database under the learner's private `data/users/<id>/` subtree,
which even the artifact's owner can't read from another account.

## D12. MVP spacing uses a fixed interval ladder, not FSRS
*2026-12-06*

Inside a chat, the tutor can't run an FSRS library, but it can apply a ladder of
1, 3, 7, 14, 30, 60 days: up one step on a pass, back to the start on a lapse.
That is close enough to start with. FSRS comes later, computed in the page.

## D13. A topic has 4–8 subskills and takes about 10–20 hours
*2026-12-06*

The pilot used about 16k tokens of context per level point. Eight coarse subskills
taken to 4/5 would pass the ~400k-token automatic compaction point. Anything bigger
gets split into a curriculum of topics (future work); for the MVP the tutor proposes
the first topic and notes the rest.

## D14. The tutor owns the topic documents; the page writes only to an inbox
*2026-12-06*

Writes are last-writer-wins. To avoid overwriting each other, the page never edits
topic documents. Disputes and level-5 reports go to `inbox`, and the tutor processes
them at the start of the next session.

## D15. The chat is the interface; the page only mirrors progress
*2026-12-06*

Supersedes the dashboard half of D10, and D14.

The first dashboard tried to steer learning from outside the conversation: a start
message to copy, a re-test form, an "explain it to someone" card, a watch-for list
and notes on where you were. In use it was unclear what to do there, and it showed
the machinery D2 and D5 say to hide. Everything now happens in chat: "continue
<topic>" picks a topic up, "/montessori" or "my topics" shows a menu, and "teach me X"
starts one. The page is read-only: each topic's beads, when it was last studied, and
the words to say to pick it up. It writes nothing, so the inbox is gone.

## D16. Topics live in one owner-only collection, `learn/`
*2026-12-06*

Supersedes D11's choice of `data/users/<id>/`. Learner data still stays out of the
repo.

The per-viewer subtree made every session start with an identity lookup, for a page
only its owner uses. Topics and session logs now sit in `learn/`, under the root rule
that only the owner (or an Editor, if one is ever invited) reads or writes. The old
`data/users/{self}` rule is still declared because the server won't remove a single
rule; nothing is stored under it.

## D17. Nothing internal is shown
*2026-12-06*

Kinds of knowledge, targets, review schedules, misconception lists, evidence logs and
field names stay in the database. The learner sees topics, subskill names, levels and
what's next, in chat and on the page. Labelling subskills by kind on the first
dashboard exposed an implementation detail that didn't help anyone learn.

## D18. Level 5 is arranged in conversation
*2026-12-06*

Updates D8. At 4/5 the tutor gives the brief in chat at a natural pause. In a later
session it asks once whether the learner got to explain it; what they couldn't answer
gets taught, and one edge-case question then decides 5/5. If they haven't yet, it
asks again no sooner than 3 days later, and stops asking after two "not yet"s.

## D19. A web app, with the chat as a second way in
*2026-12-06*

Updates D15 and, once the app's record is live, D16.

The chat works for one topic at a time, but a curriculum, planning across subjects
and other people need a place of their own. Montessori becomes a web app (design in
`web-app.md`). The chat stays: the app will run an MCP server, so a Claude chat or
Claude Code can tutor from the same record on the owner's Claude subscription. Until
that server exists the skill keeps using `learn/`; then `learn/` is imported once and
kept read-only, so there is never more than one live record.

## D20. One learner first, then others by invitation
*2026-12-06*

The owner uses the app alone for about a week, then invites people. Every table
carries `user_id` and sign-in exists from the start, so adding people takes
invitations, not a migration. Each person gets their own subjects and record.

## D21. The owner's API key, with an alert above $10 an hour
*2026-12-06*

The app calls the Claude API with the owner's key. Cost doesn't matter unless it goes
over $10 an hour. Every model call records its tokens and cost; when the last 60
minutes cost more than the limit ($10 by default, editable), the app says so in the
open session and on Settings. It never stops anything by itself. Study in a Claude
chat runs on the owner's subscription and costs the key nothing unless re-grading is
switched on. All roles stay on Opus 5.5; a cheaper model is the owner's call.

## D22. TypeScript, Next.js and Postgres
*2026-12-06*

One language for the pages, the planner and the MCP server, and Postgres for the
record, with Drizzle for the schema. Hosting is still open.

## D23. Subjects own their skills; transfer is a separate layer
*2026-12-06*

The first draft shared one skill graph across subjects. Instead, each subject owns
its skills and the links between them. Connections across subjects ("bridges") live
in their own module and table, behind a four-call interface. They add placement
questions and give the guide analogies, but never set a level, schedule a review or
steer the planner: knowledge doesn't reliably carry from one context to another, so
it has to be shown, not assumed (Gick & Holyoak 1980; Barnett & Ceci 2002). Switching
the layer off leaves every subject working.

## D24. The look of a calm, inviting classroom
*2026-12-06*

The app should feel like a normal, inviting learning environment: daylight and white
walls, sage felt mats, birch shelves, golden beads for earned levels, and the
progress page's type (Fraunces and Figtree). No streaks, badges, points, confetti or
leaderboards; the only motion is a bead dropping into place. First screens:
https://claude.ai/artifact/FTbEbnyYoCbDsb3oo3DMwq

## D25. Missing facts are told, never hinted at
*2026-12-06*

Refines the upstream "don't give the answer" rule, which suits reasoning but not
facts. In dogfooding (Model benchmarks), the tutor asked what setting could make large
outputs fail, hinted at it, and called it "the part we just discussed", though the
learner had never been told about the maximum-output-tokens setting. The hints
produced a confident wrong guess (autocompaction). Now the tutor checks what a
question depends on before asking: a fact the learner hasn't used correctly is stated
first, and a wrong answer caused by a missing fact gets the fact at once. Having
mentioned something doesn't count as the learner knowing it. In the web app the
observer flags missing facts and the planner tells the guide to state them.

## D26. Host on Vercel with Neon
*2026-12-06*

Settles hosting, left open in D22. Vercel runs Next.js with no setup, and a guide turn
streams well inside its 300-second function limit; the architect lays out one unit
per call to stay inside it. Neon's free Postgres scales to zero between sessions
rather than pausing a project after a week idle. Fly stays the fallback if anything
needs to run longer. Vercel's free plan is for non-commercial use; move to Pro if that
changes.

## D27. The record moves to an MCP server first
*2026-12-08*

Builds the web app from the back, starting with what the chat needs. The skill had grown
to about 330 lines, mostly bookkeeping (document shapes, review boxes, write
checkpoints) that every line of teaching had to compete with. Now a server keeps the
record and makes the decisions that are rules, not judgment: the level rule, FSRS review
scheduling (replacing the box ladder), misconception status, and spending. Each tool
result carries a `directive` saying what to do next. The skill is back to about the
size of upstream: teaching, plus which tool to call when.

- The chat still grades, because it saw the answer. With `REGRADE=on` an observer on
  the API key re-grades each check strictly, and its verdict wins (separate grader,
  D21).
- The connector is a secret address until invitations need real sign-in.
- The three topics were imported from the artifact database; the progress page and its
  database are left as they are for now.

## D28. Two edits from the research, on trial; three left out
*2026-12-22*

[research-person.md](research-person.md) suggested five changes to the skill's text. The
owner's concern was that more instructions would mean less questioning, so only the two
that protect or add questioning go in, as additions to lines that were already there:

- When a level goes up, say in one line what the learner can now do. Real, specific
  success is what builds "I can learn this".
- Refines D7: at levels 0–1, skip the worked example when the learner has already used
  the idea correctly unprompted. Prior knowledge is the strongest reason to change method.

Left out: easing off on frustration (the server already says to explain after two misses
in a row, and to offer a break or an easier angle after several), offering small choices
(spends a turn on something other than the topic; "harder", "easier" and "just tell me"
exist), and opening each skill with the goal (the tutor already gets it at session start).

On trial: the owner compares it with the previous skill in their own sessions. If it asks
less, explains more or feels pedantic, revert both lines.

## D29. "Held": delayed re-tests, read by the owner only
*2026-12-22*

Answers whether learning sticks (roadmap goal 3) without a schema change or anything the
tutor reads.

- **Reached.** A subskill has "reached target" the first time replaying its checks
  through the level rule (D27) gives its target level.
- **Re-test.** A review check (`is_review`) on that subskill. The 1-week re-test is the
  first review 7–29 days after reaching target; the 1-month re-test is the first review
  30 or more days after. Only the first in each window counts, so a lucky second try
  can't rescue a miss.
- **Held.** That check was `right` and not prompted. `partial`, `wrong` or hinted is not
  held. A window that has opened with no review in it is "due, not re-tested"; before it
  opens, it isn't counted.
- **Where.** `GET /api/retention/<MCP_SECRET>` returns plain text per topic: how many
  are at target, and for each window how many are due, re-tested and held. It is a
  plain route, not an MCP tool, so the tutor's tools, directives and results are
  unchanged. Reviews are still scheduled by FSRS as before; this only reads them, so a
  window with no review means FSRS hasn't asked yet, not that the learner skipped it.

## D30. Merging to main deploys; nothing else does
*2026-12-22*

Until now production was deployed by hand, so merged work wasn't live. The repo gets
connected to Vercel, and a merge to `main` deploys. The owner's merge is the approval.

A build also migrates the database, so two things keep unmerged work away from learner
data: `app/vercel.json` turns deployments off for every branch but `main`, and the build
skips the migration on a preview. Migrations should only add, because the old version
keeps serving while a new one builds.

## D31. Passkey sign-in for the owner, set up with the connector secret
*2026-12-22*

The web app needs a real sign-in (issue #14). It is a passkey, using
`@simplewebauthn`: no email provider, no password, no outside account.

- Only the owner can get in. `/setup` asks for `MCP_SECRET` (in a POST body, never a
  URL) and registers a passkey on the owner's existing row, so the signed-in page shows
  the record the chat already uses. After five wrong tries in 15 minutes it refuses
  every try for the rest of the window. `/setup` is also the way back after a lost
  device.
- Sign-in uses discoverable credentials and never creates one.
- A login is a random token in a `__Host-` cookie; the database holds only its hash,
  and it lasts 30 days. Mutating routes also require our own `Origin`. The proxy only
  turns away requests with no cookie; pages and routes check the database.
- The connector and `/api/retention` still check only the secret.
- A passkey is bound to its domain. `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` must be set
  in production (`montessori-gilt.vercel.app`). If the app moves, the owner repeats
  `/setup` on the new host. Nothing in the record changes.
- Migration `0001` only adds tables.
- `MCP_SECRET` is the master credential: it can add a passkey even when one exists.
  Removing a passkey ends every login. The `/setup` throttle is check-then-act, so
  a burst of parallel tries can slightly exceed five; the secret is 32+ characters, so
  that is accepted.

## D32. The web app's tutor: a saved conversation, one model, bounded context
*2026-12-22*

The owner won't redo learning, so the conversation lives on the server (issue #14).

- One Claude call plays guide and observer, as the chat does, and reports each graded
  answer through `recordCheck`, so levels, FSRS and misconceptions move by the same
  rules. The skill file is the single source of teaching rules and is unchanged.
- Each model message is a row in `turns` (migration `0002`, adds only). A typed message
  is saved before the model runs; the same `client_id` again is the same message. A
  reply in flight is `streaming`, and counts as failed after the function limit.
- A graded answer is recorded once per typed message (`tool_runs`, keyed by turn, skill
  and level), so Retry never records it twice.
- Handover notes are checkpointed by a low-effort summariser call after graded answers
  and every 10 messages, so leaving a session open loses nothing. "Stop for today" and
  the 12-hour resume rule close a session from its latest checkpoint.
- The model sees the summary plus about 20k tokens of recent turns, cut on a typed
  message. The stored transcript is never trimmed.
- Replies are not streamed token by token yet: the server saves the reply when it ends
  and the page shows it. Simpler to retry and resume; switch to streaming later.
- `recordCheck` and saving its `tool_runs` row are two writes: a crash between them
  could record a check twice on retry. Accepted for one learner.

## D33. Starting a new topic in the web app: the conversation comes before the topic
*2026-12-22*

The owner asked for a button to pick a new topic. In the chat, the tutor asks a few
questions and only then calls `create_topic`. The web app now does the same.

- New topic asks what they want to learn and opens a session with no topic
  (`sessions.subject_id` may be null, migration `0004`). The tutor follows the skill's
  "Starting a new topic" section, which is unchanged.
- One step is added in the app's own instructions, not the skill: after the diagnostic
  the tutor shows what it would cover and what it would leave for later, and the learner
  narrows or widens it before `create_topic`. The app can't change a topic's skills
  afterwards. This is an instruction to the model; the server can't check agreement.
- Only these sessions are offered `create_topic`. It also starts the session, and it
  gives the topic to the session in the same transaction that creates it, so a retry
  after a crash finds the topic instead of making a second one.
- Leaving before the topic exists loses nothing: it waits at the top of the list with
  Continue and Remove. Remove only closes the session.
- The chat and the web app share one definition of a topic (`topic-input.ts`).
- `create_topic` now refuses only the same name. Before, it also refused a name that
  contained another topic's, so "Kubernetes networking" couldn't sit beside
  "Kubernetes". This changes the chat connector too.

## D34. The web app draws the tutor's Markdown
*2026-12-23*

The owner saw asterisks instead of bold. The tutor writes Markdown, as it does in the
chat, so the page now draws it with `react-markdown` and `remark-gfm`. Telling the tutor
to avoid Markdown would have changed how it teaches.

- HTML in a reply is shown as text, and images are dropped, so a reply can't load or run
  anything. What the learner types is always plain text.
- Enter sends and Shift+Enter starts a new line. On a phone the return key says "send".
