# Montessori as a web app

Status: **draft, first decisions made** (D19–D24), 2026-12-06. What is still open is
listed at the end.

Screens, clickable, with sample data: https://claude.ai/artifact/FTbEbnyYoCbDsb3oo3DMwq

**In short:** keep the conversation as it is, and move the bookkeeping out of the
model. Each subject gets shelves of skills you can see and edit. Your progress
becomes a record built from graded evidence. A planner in plain code decides what
each session covers, across all your subjects. Claude plays two roles on every turn:
a guide who talks to you and an observer who grades. Connections between subjects
live in a separate layer that can be switched off. You can study in the app, on your
API key, or in a Claude chat on your subscription, against the same record.

## Why leave the chat

The chat version works for one topic at a time. Dogfooding already shows where it
stops:

- **Topics are islands.** Reviews only come up in the topic you open. With two topics
  (Kubernetes, Model benchmarks), one is always going stale, and nothing plans across
  them.
- **There is no structure above a topic.** A big subject gets a flat `later` list, and
  nothing notices when two topics overlap.
- **The curriculum is invisible.** You can't see the plan, reorder it, or say "I know
  this already" except by talking.
- **The model keeps its own books.** It grades its own questions, works out review
  dates in its head, and carries the whole session in one growing context (about 16k
  tokens per level point in the pilot). Grading drift and lost state follow.
- **Other people can't take part.** Level 5 depends on you reporting back in chat.

## Decided so far

| Question | Decision | Entry |
|---|---|---|
| Who uses it | You alone for about a week, then others by invitation. Built for several people from the start | D20 |
| Who pays | Your own API key. The app tells you when an hour costs more than $10 | D21 |
| Stack | TypeScript, Next.js, Postgres | D22 |
| Subjects | Each subject owns its skills. Connections across subjects are a separate layer | D23 |
| Look | A calm, inviting classroom | D24 |
| The chat skill | Stays, as a second way in through an MCP server on the app | D19 |

## Design principles

1. **The conversation is the product.** The app gets you into a session in one tap
   and stays out of the way while you're in it.
2. **The model writes the words; code keeps the books.** Curriculum structure, levels,
   review schedules and evidence live in the database and follow written rules.
   Claude drafts curricula, asks questions and grades answers, but holds no state.
3. **Claude proposes, you decide.** Claude drafts the curriculum and you can edit it.
   Claude grades and you can dispute. Level 5 needs a real person.
4. **Show the map, hide the machinery.** The curriculum is yours to see and steer.
   Reviews, schedules, misconception lists and grading stay out of sight (D5, D17).
5. **A small core, with optional layers.** The core is the shelves, the record, the
   planner and the two Claude roles. Anything else plugs in through a narrow
   interface and can be switched off without breaking a subject. Transfer between
   subjects is the first such layer.

### Borrowed from Montessori

| Montessori idea | What it means here |
|---|---|
| The prepared environment: materials on open shelves, simple to complex | Each subject is a set of shelves you can see and choose from, prepared by Claude and edited by you |
| Isolation of difficulty: each material teaches one thing | Each skill isolates one difficulty and can be checked with two or three questions |
| Control of error: the material shows the child their own mistake | Exercises with ground truth (run the code, check the prediction) wherever the subject allows |
| The three-period lesson: "this is", "show me", "what is this?" | A new skill goes from a short introduction, to recognising it, to recalling and using it (levels 1–4) |
| Freedom within limits | You can pick any skill whose prerequisites are ready; the planner suggests, never forces |
| The guide observes and keeps records | A separate observer grades every answer and keeps the evidence |
| Mixed ages: older children teach younger ones | Level 5: explain it to a real person |
| The uninterrupted work cycle | No notifications, badges or side quests inside a session |

## How it works

```
  Shelves ────────► Planner ────────► Guide ◄────► you
  (curriculum)      (what next)         │
      ▲                 ▲               ▼
      └───────────── Record ◄──────── Observer
                     (evidence, levels, memory)

  Optional:  Bridges  reads Shelves and Record, offers placement questions
                      and analogies, writes only its own table
```

- **Shelves:** what there is to learn in a subject, and in what order.
- **Record:** what you've shown you can do, and what you're likely to forget.
- **Planner:** decides what happens next. Plain code.
- **Guide and observer:** the two Claude roles. The guide teaches; the observer grades
  each answer from a few turns of context, with judging as its only job.
- **Bridges:** the transfer layer. It links skills in different subjects and is never
  needed for anything to work.

### Shelves: the curriculum

| Level | What it is | Size |
|---|---|---|
| Subject | Something you want to learn, tied to a goal ("Step Functions, to build and debug the pipeline at work") | Any size |
| Unit | A coherent shelf of skills ("When steps fail") | 3–8 skills, a few hours |
| Skill | One thing you can do, as a can-do sentence ("Say what happens to a Service's traffic when a pod fails readiness") | 20–60 minutes to reach 4/5 |

**Each subject owns its skills.** A skill sits on one shelf of one subject, and links
only to skills in the same subject:

- **prerequisite:** B needs A first. The planner offers B once A is at 3/5.
- **confusable:** A and B are easily mixed up. They're never introduced in the same
  session, and once both are known their reviews sit side by side.
- **covers:** practising B also exercises A, so a pass on B counts as a partial review
  of A (Math Academy's fractional implicit repetition).

What two subjects have in common is the transfer layer's job, not a matter of sharing
skills. A shared skill would give one level to two different abilities: retries in
Step Functions and reconciliation in Kubernetes are related, but being able to do one
doesn't mean you can do the other.

**How a subject gets built:**

1. **Goal.** One or two questions: what you want to be able to do, and what you
   already know. A deadline or hours per week are optional.
2. **Outline.** Claude drafts the units, with rough hours and an explicit "left out"
   list. The transfer layer may add connections to your other subjects, each of which
   you can remove. You edit the outline, or say it looks right.
3. **The first unit in detail.** Only the first unit is broken into skills: can-do
   sentence, kind of knowledge, prerequisites, confusables, and two or three likely
   misconceptions. Later units are laid out as you get close to them, using what's
   known about you by then.
4. **Placement.** A short adaptive diagnostic across the unit, with a few probes into
   later units so you can skip what you know.

**Keeping it good:**

- Code checks every draft: no cycles, no orphan prerequisites, skills within size.
- **Prerequisite repair.** When the observer traces failures to something missing
  ("doesn't know what variance is"), the planner proposes a short detour skill in one
  line, and the shelves gain it.
- **Subject templates** give Claude a proven order for common kinds of subject: for
  programming, trace code before writing it (Xie et al. 2019); likewise languages,
  maths and systems.
- Every change to the shelves is logged with who made it, Claude or you, and can be
  undone.

### Record: evidence, levels, memory

- **Evidence is the source of truth.** Every graded answer is a check: skill, question,
  the level it probes, your answer, the verdict, whether you'd just been told, the
  inferred confidence, any misconception it shows, and who graded it (the app's
  observer, or Claude in a chat). Levels and schedules are derived from checks, so
  when a rule changes, history can be recomputed.
- **Levels** follow the rule we already use: up to N after two correct checks that
  probe level N, on different turns, at least one unprompted. A failed review costs a
  level.
- **Memory** uses FSRS for each skill and each misconception (`ts-fsrs`), replacing
  the fixed ladder (D12). Verdicts map to FSRS grades: wrong is Again, partial is
  Hard, right is Good, and right with confidence is Easy.
- **Misconceptions** are recorded when the same wrong idea shows up twice or in two
  skills, and resolved after two correct unprompted checks on different days.
- **Notes:** a few plain lines per skill ("proposed behavioural equivalence unprompted;
  hasn't said what counts as output"), rewritten at the end of each session.

### Planner: what happens next

Deterministic code. At the start of a session it builds an agenda:

1. **Warm-up:** the easiest due review, from any subject.
2. **Focus:** the skill you picked, or else the ready skill that unlocks the most.
   Never one confusable with something introduced in the last two days, and at most
   two new skills a session.
3. **Reviews along the way:** up to about five due items across all subjects,
   interleaved, confusable pairs side by side, asked at natural pauses.
4. **Close:** one unprompted check on today's focus, then a line on what's next.

It re-plans after every graded answer. A miss caused by a fact you were never given
(the observer's `missing_fact`): "state the fact, then ask again" (D25). Two misses on
the same reasoning: "explain it, then
re-test from another angle". A level up: "consider moving on". Three misses on things
you knew: "offer a break". Its decisions reach the guide as short directives. You can
always override: "something else", "harder", "just tell me".

**Today** is the planner run across all your subjects: one button, about 20 minutes,
everything due folded in, no counts shown.

### Guide and observer: the two Claude roles

**The guide** is the tutor you know: one question at a time, no answer until two or
three tries, short explanations only for new material, a method that fits the kind
of knowledge, no flattery. It sees:

- the stable rules, cached;
- the subject's goal and context, and the current unit's skills with levels, added
  when the focus changes;
- this session's conversation, and only this session's;
- the planner's latest directive, and any analogy line from the transfer layer.

Directives arrive as mid-conversation system messages, so the cached prefix survives
and the guide never has to remember the plan. Each session starts fresh from the
record, so context never grows beyond one session.

**The observer** grades. For each message you send, it gets the last few turns, the
skill's can-do sentence and its misconceptions, and returns structured output:

```json
{
  "gradeable": true,
  "skill": "k8s-service-readiness",
  "probes_level": 3,
  "verdict": "partial",
  "prompted": false,
  "confidence": "high",
  "misconceptions": ["m4"],
  "new_misconception": null,
  "missing_fact": null,
  "note": "Knows traffic stops; thinks kube-proxy watches the probes."
}
```

**On each turn** the two run in parallel. The guide streams its reply at once (it
notices a wrong answer by itself); the observer's verdict updates the record and
shapes the next directive. A level change shows as a bead dropping into place beside
the chat, so the guide no longer prints the skill map.

**A workflow, not an agent.** Code decides what happens next and the model only
writes, so this runs on the plain Messages API:

| Role | Model | Effort | Output | When |
|---|---|---|---|---|
| Guide | `claude-opus-5-5` | low or medium, measured | streamed text | every turn |
| Observer | `claude-opus-5-5` | low | structured JSON | every message you send |
| Architect | `claude-opus-5-5` | high | structured JSON | new subject, unit expansion, repair, bridge proposals |
| Summariser | `claude-opus-5-5` | low | structured JSON | end of session |

### Transfer between subjects

Using what you know from one subject in another is worth designing for, but not by
merging subjects into one skill graph:

- **Transfer isn't automatic.** People given an analogous solution mostly fail to use
  it until someone points out the connection (Gick & Holyoak 1980), and how far
  knowledge travels depends on how different the new context is (Barnett & Ceci
  2002). Crediting a skill in one subject for a skill in another would inflate
  levels.
- **A level should mean one ability.** See the retries example above.
- **Coupling.** With one graph, every curriculum edit can ripple into every subject,
  and the shelves editor has to reason about all of them at once.

So connections live in their own layer, as **bridges**: a pair of skills in two
different subjects, a kind, a one-line reason, a status (proposed, confirmed,
rejected) and the outcomes recorded so far.

| Kind | Example | What it does |
|---|---|---|
| Same idea | Scoring outputs (Model benchmarks) and checking a model's output before the next step (Step Functions) | Adds one placement question, asked in the new subject's terms, instead of starting from zero |
| Analogy | Deployments & reconciliation (Kubernetes) and retries (Step Functions) | Gives the guide a line to set the two side by side: what's alike and what isn't. Comparing two cases helps the shared principle stand out (Gentner et al. 2003) |
| Builds on | Containers & why orchestration (Kubernetes) and running a container as a step (Step Functions) | Placement checks the older skill first, and the guide can lean on it |

**Rules:**

- The architect proposes a few bridges when it drafts a subject or lays out a unit,
  each with its reason. You can remove any ("Not related"); removed ones aren't
  proposed again.
- A bridge never changes a level, a review or the planner's choice. Only checks do.
  A same-idea bridge earns a question, and your answer is what counts.
- Each bridged question's result is recorded against the bridge. Bridges that keep
  failing stop being used. After a few subjects this shows whether transfer happens
  for you at all, which is worth knowing.
- Switch the layer off and nothing else changes.

**The interface** is four calls, made by the core at four points. An empty answer is
normal.

```ts
interface Transfer {
  suggestBridges(subjectId: string): Promise<Bridge[]>; // after a subject or unit is drafted
  placementHints(subjectId: string): Promise<Probe[]>; // extra placement questions
  analogiesFor(skillId: string): Promise<string[]>; // lines for the guide's context
  recordOutcome(bridgeId: string, checkId: string): Promise<void>;
}
```

The layer reads the core's tables and writes only its own. Nothing in the core reads
`bridges`.

**Hugging, the other half.** Perkins & Salomon (1988) pair bridging with "hugging":
making practice look like the place you'll use it. That needs no extra layer. The
guide already sees the subject's goal and context, so its questions about Step
Functions use your pipeline, not a generic order-processing demo.

**What you see:** "From your other subjects" when a subject is drafted, each with
"Not related"; on a skill's details, one line such as "Related: Deployments &
reconciliation in Kubernetes". Nothing else.

### Spending

- Every model call is logged with its role, model, token counts (input, output, cache
  reads and writes) and cost, from a price table kept in code.
- When the last 60 minutes cost more than your limit ($10 by default, editable), the
  app tells you: a notice at the top of the open session, at most once an hour, and
  on Settings. It never stops anything by itself; that stays your call.
- Settings shows this hour, today and this month, and this hour against the limit.
- The expected cost is about $1–3 per hour of study, assuming prompt caching and about
  50 turns an hour. Measure it in the first week. Going over $10 would take something
  unusual, such as a bug that loops, so code also caps retries per turn.
- Study in a Claude chat costs the key nothing, unless re-grading is on.
- The cheap saving, if one is ever needed: run the observer on `claude-haiku-5-5`,
  only if an eval shows it grades like Opus.

### Two ways in: the app and a Claude chat

- The app runs an MCP server beside the web pages. Added to Claude as a custom
  connector (or to Claude Code), it lets a Claude chat tutor from the same record, on
  your Claude subscription.
- Its tools, roughly: `my_subjects` (the menu), `start_session` (the planner's agenda,
  the rules, the subject's context, the reviews due), `record_check` (one graded
  answer), `next_step` (the planner's next directive), `end_session` (notes for next
  time) and `propose_change` (an edit to the shelves, logged like any other).
- In a chat, Claude plays guide and observer at once, as the skill does today, but
  keeps no books. It reports each graded answer with `record_check`, and the app's
  code updates levels and schedules. Those checks are marked as graded in chat.
- **Re-grading**, off by default: the app's observer re-grades chat checks on your
  key. Where the two disagree, the observer's verdict counts, and the pair is kept as
  test data for the grader.
- The skill shrinks to the conversation rules plus "use these tools". Until the MCP
  server exists it keeps using `learn/`. Then `learn/` is imported once and kept as a
  read-only archive, so there is only ever one live record.

## What you see

The look is a normal, inviting learning environment: a Montessori classroom in
daylight, not an app that wants your attention (D24).

- **Daylight and white walls:** a white page, generous space, one thing to attend to
  at a time.
- **Felt mats:** each subject sits on a soft sage mat, as on the progress page.
- **Birch shelves:** units are shelves, with a thin wooden edge under their skills.
- **Golden beads:** a level is five beads, and earned ones are gold. A bead dropping
  into place is the only motion.
- **Type:** Fraunces for headings and Figtree for text, as on the progress page.
- **Nothing that nags:** no streaks, badges, points, confetti, leaderboards or red
  dots. In a session there is only the conversation and the current shelf.
- **Plain words on buttons:** "Start", "Stop for today", "I know this", "Not related".

The screens (link at the top):

- **Today:** one button for about 20 minutes of work, and your subjects as mats of
  bead rows.
- **Session:** the conversation, with the current shelf beside it on a laptop and
  below it on a phone. "Just tell me", "Harder", "Easier" and "This level is wrong"
  sit in a quiet menu by the answer box. In the prototype, Send earns a bead; a tweak
  shows the spending notice.
- **Shelves:** a subject's units as shelves. Choose a skill to see what it's for and
  what it needs, then practise it or test out with "I know this" (two questions).
  Skills still waiting on a prerequisite are drawn with a dashed edge.
- **New subject:** a short conversation, then the outline with connections to your
  other subjects, then placement.
- **Settings:** spending and the alert, the API key, the Claude connector,
  re-grading, and people.

## People in the loop

- **Invitations.** After about a week, you invite people by email. Each gets their own
  subjects and record, studies on your key, and counts toward your spending alert.
- **Level 5, properly.** At 4/5 the guide suggests explaining the skill to someone.
  The app gives you a one-page sheet to write your explanation on, and optionally a
  link where the other person can leave the questions they asked. Those questions come
  back in your next session, so real people's curiosity becomes material.
- **Steering the curriculum.** Every Claude draft is editable, every edit is logged,
  and you can ask why something sits where it does.
- **Disputes and errata.** "This level is wrong" re-tests with two fresh questions.
  "That's not right" about something the guide said records an erratum, which the
  guide sees in later sessions.
- **Later, a mentor.** Someone you invite sees a subject's shelves and misconceptions,
  and leaves notes the guide uses. This waits until the one-person version is good.

## Data model

Postgres. Every row carries `user_id`, even while there is one user.

**Core**

| Table | Holds |
|---|---|
| `users` | email, name, role (owner or learner), who invited them |
| `invites` | email, token, expiry, whether accepted |
| `subjects` | title, goal, context, status |
| `units` | subject, title, order, outlined or laid out |
| `skills` | unit, order, can-do sentence, kind, minutes, misconception catalogue |
| `skill_links` | two skills of one subject: prerequisite, confusable or covers, with a weight |
| `skill_state` | per learner: level, FSRS memory, notes |
| `misconceptions` | per learner: text, skills, times seen, status |
| `sessions` | subject, agenda, start, end, summary, app or chat |
| `turns` | role, text, directive |
| `checks` | the evidence described above, including who graded it |
| `briefs` | level-5 sheets, shared links, questions brought back |
| `curriculum_changes` | every edit to the shelves, by Claude or by you |
| `model_calls` | role, model, token counts, cost, time |

**Transfer layer**, its own module

| Table | Holds |
|---|---|
| `bridges` | two skills in different subjects, kind, reason, status, who proposed it, outcomes |

## Stack

- TypeScript throughout: Next.js, Postgres with Drizzle for the schema. Hosting is
  open: Vercel or Fly, Neon or Supabase.
- `@anthropic-ai/sdk`: streaming for the guide, structured outputs for the observer,
  architect and summariser, prompt caching on the stable prefix. The usage figures
  on every response go to `model_calls`.
- The API key is a server secret. It never goes into the database or to the browser.
- `ts-fsrs` for scheduling.
- An MCP server in the same app (`@modelcontextprotocol/sdk`, streamable HTTP), with
  sign-in so only you reach your record.
- Sign-in with a passkey or an email link; invitations by email.
- Later, Pyodide in the browser for Python exercises that really run.

## From here to there

The chat skill keeps working throughout.

1. **The core loop, for you.** The schema, users included; import of the `learn/`
   topics (subskills become skills, reviews become FSRS cards, checks carry over); the
   planner; the session screen with guide and observer; Today; read-only shelves;
   usage logging and the $10-an-hour alert. Done when you'd rather use it than the
   chat.
2. **One record, two ways in, and other people.** The MCP server; the skill switched
   over to it and `learn/` archived; invitations. This comes second so the chat and
   the app never keep separate records, and so others can join after your first
   week.
3. **Curriculum.** The subject builder (goal, outline, units laid out as you reach
   them), editable shelves, prerequisite repair, confusable and covering links. Then
   the transfer layer.
4. **Practice and people.** Exercises with ground truth, level-5 sheets with shared
   links, delayed re-tests and a view of what you've retained, a mentor view.

## Still open

1. **Invitees' keys.** Do they study on your key, or bring their own? The screens
   assume yours.
2. **Hosting.** Recommended: Vercel and Neon. Both start free; Neon scales to zero
   between sessions instead of pausing a project after a week idle, as Supabase's free
   plan does; a guide turn streams well inside Vercel's 300-second function limit, and
   the architect lays out one unit per call to stay inside it. Fly is the fallback if
   anything needs to run longer. Waiting for your OK.
3. **Chat-graded checks.** With re-grading off, do they count fully, as in the skill
   today, or does a level of 4 need at least one check graded by the app?
4. **The observer's model.** Haiku only if an eval shows it grades like Opus.
5. **Does transfer happen for you?** The bridge outcomes will say after a few
   subjects. If it doesn't, the layer stays off.
