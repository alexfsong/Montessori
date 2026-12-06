# Montessori as a web app

Status: **draft for discussion**, 2026-12-06. Nothing here is decided until it is
recorded in `decisions.md`. The choices that need a call are collected at the end.

**In short:** keep the conversation as it is, and move everything else out of the
model. The curriculum becomes shelves of skills you can see and edit, shared across
subjects. Your progress becomes a record built from graded evidence. A planner in
plain code decides what each session covers, across all your subjects. Claude plays
two roles on every turn: a guide who talks to you and an observer who grades.

## Why leave the chat

The chat version works for one topic at a time. Dogfooding already shows where it
stops:

- **Topics are islands.** Reviews only come up in the topic you open. With two topics
  (Kubernetes, Model benchmarks), one is always going stale, and nothing plans across
  them.
- **There is no structure above a topic.** A big subject gets a flat `later` list.
  Topics that overlap, such as the statistics inside Model benchmarks, can't share
  what you already know.
- **The curriculum is invisible.** You can't see the plan, reorder it, or say "I know
  this already" except by talking.
- **The model keeps its own books.** It grades its own questions, works out review
  dates in its head, and carries the whole session in one growing context (about 16k
  tokens per level point in the pilot). Grading drift and lost state follow.
- **Other people can't take part.** Level 5 depends on you reporting back in chat.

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

### Borrowed from Montessori

The name turns out to be a good guide:

| Montessori idea | What it means here |
|---|---|
| The prepared environment: materials on open shelves, simple to complex | The curriculum is a set of shelves you can see and choose from, prepared by Claude and edited by you |
| Isolation of difficulty: each material teaches one thing | Each skill isolates one difficulty and can be checked with two or three questions |
| Control of error: the material shows the child their own mistake | Exercises with ground truth (run the code, check the prediction) wherever the subject allows |
| The three-period lesson: "this is", "show me", "what is this?" | A new skill goes from a short introduction, to recognising it, to recalling and using it (levels 1–4) |
| Freedom within limits | You can pick any skill whose prerequisites are ready; the planner suggests, never forces |
| The guide observes and keeps records | A separate observer grades every answer and keeps the evidence |
| Mixed ages: older children teach younger ones | Level 5: explain it to a real person |
| The uninterrupted work cycle | No notifications, badges or side quests inside a session |

## How it works

Four parts, each with one job:

```
  Shelves ────────► Planner ────────► Guide ◄────► you
  (curriculum)      (what next)         │
      ▲                 ▲               ▼
      └───────────── Record ◄──────── Observer
                     (evidence, levels, memory)
```

- **Shelves:** what there is to learn, and in what order.
- **Record:** what you've shown you can do, and what you're likely to forget.
- **Planner:** decides what happens next. Plain code.
- **Guide and observer:** the two Claude roles. The guide teaches; the observer grades
  each answer from a few turns of context, with judging as its only job.

### Shelves: the curriculum

Three levels, each sized to stay manageable:

| Level | What it is | Size |
|---|---|---|
| Subject | Something you want to learn, tied to a goal ("Kubernetes, to run our services at work") | Any size |
| Unit | A coherent shelf of skills ("Networking") | 4–8 skills, a few hours |
| Skill | One thing you can do, as a can-do sentence ("Say what happens to a Service's traffic when a pod fails readiness") | 20–60 minutes to reach 4/5 |

Skills are linked three ways:

- **prerequisite:** B needs A first. The planner offers B once A is at 3/5.
- **confusable:** A and B are easily mixed up. They're never introduced in the same
  session, and once both are known their reviews sit side by side.
- **covers:** practising B also exercises A, so a pass on B counts as a partial review
  of A (Math Academy's fractional implicit repetition).

**Skills belong to you, not to a subject.** One graph holds every skill you've
learned, and a subject is a view onto it. When a new subject needs "comparing two
error rates", it links the skill you already have instead of starting from zero.

**How a subject gets built:**

1. **Goal.** One or two questions: what you want to be able to do, and what you
   already know. A deadline or hours per week are optional.
2. **Outline.** Claude drafts the units, with rough hours and an explicit "not
   covered" list, and links skills you already have. You edit it, or say it looks
   right.
3. **The first unit in detail.** Only the first unit is broken into skills: can-do
   sentence, kind of knowledge, prerequisites, confusables, and two or three likely
   misconceptions. Later units are expanded as you get close to them, using what's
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
  inferred confidence, and any misconception it shows. Levels and schedules are
  derived from checks, so when a rule changes, history can be recomputed.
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

It re-plans after every graded answer. Two misses on the same idea: "explain it, then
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
- the subject's goal and the current unit's skills with levels, added when the focus
  changes;
- this session's conversation, and only this session's;
- the planner's latest directive.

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
| Architect | `claude-opus-5-5` | high | structured JSON | new subject, unit expansion, repair |
| Summariser | `claude-opus-5-5` | low | structured JSON | end of session |

**Cost:** roughly $1–3 per hour of study, assuming prompt caching, about 50 turns an
hour and Opus 5.5 for both per-turn roles. This is an estimate to replace with
measurements in the first week. Running the observer on `claude-haiku-5-5` is the
obvious saving, but only if an eval shows it grades like Opus.

## What you see

Today, a session, the shelves, and starting something new. The sketches below are
illustrative, including the finer Kubernetes skills.

**Today** is the home screen: one button, and your subjects as the felt mats from the
progress page.

```
Montessori                                            + New subject

  About 20 minutes today
  [ Start ]

  ┌ Kubernetes ─────────── 50% ┐   ┌ Model benchmarks ────── 36% ┐
  │ Services       ●●●○○  next │   │ Scoring outputs   ●●●○○     │
  │ …                          │   │ …                           │
  └────────────────────────────┘   └─────────────────────────────┘
```

**A session** is the conversation, full width on a phone. On a laptop, the current
unit sits beside it as a narrow column of bead rows, and you see beads drop in as you
earn them. A quiet menu holds "just tell me", "harder", "easier" and "stop for
today". An exercise opens a panel; later, a code editor that really runs.

```
┌───────────────────────────────────────────┬──────────────────────┐
│ Kubernetes · Services                     │ Networking           │
│                                           │ Services     ●●●○○   │
│ A pod behind a Service starts failing its │ Cluster DNS  ○○○○○   │
│ readiness probe. What happens to the      │ Ingress      ○○○○○   │
│ traffic that was going to it?             │                      │
│                                           │                      │
│ ┌───────────────────────────────────┐  ⋯  │                      │
│ │ Type your answer                  │  →  │                      │
│ └───────────────────────────────────┘     │                      │
└───────────────────────────────────────────┴──────────────────────┘
```

**The shelves** show one subject: units as rows, skills in order from simple to
complex. Ready skills are full strength; ones still waiting on prerequisites are
faded. Tap a skill to start it, see what it needs, or say "I know this" for a
two-question check. Edit lets you add, remove or reorder, and Claude checks your edit
for missing prerequisites.

```
Kubernetes: run our services at work                           Edit
Cluster basics  Containers ●●○○○   Architecture ●●●○○   Pods ●●●○○
Workloads       Deployments ●●●●○  Rollouts ○○○○○       Jobs ○○○○○
Networking      Services ●●●○○     Cluster DNS ○○○○○    Ingress ○○○○○
Configuration   ConfigMaps ●●○○○   Secrets ○○○○○
Storage         Volumes ●○○○○      StatefulSets ○○○○○
Not covered: Helm, operators, service meshes                Add one
```

**Something new** is a short conversation about the goal and what you know, then the
outline to look over, then placement questions, and you're in.

## People in the loop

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

Postgres. Every row carries `user_id` from the start, even with one user.

| Table | Holds |
|---|---|
| `subjects` | title, goal, context, status |
| `units` | subject, title, order, outline or expanded |
| `skills` | can-do sentence, kind, minutes, misconception catalogue |
| `unit_skills` | which skills a unit shows, in order; a skill can sit in several units |
| `skill_links` | from, to, prerequisite / confusable / covers, weight |
| `skill_state` | per learner: level, FSRS memory, notes |
| `misconceptions` | per learner: text, skills, times seen, status |
| `sessions` | agenda, start, end, summary |
| `turns` | role, text, directive |
| `checks` | the evidence described above |
| `briefs` | level-5 sheets, shared links, questions brought back |
| `curriculum_changes` | every edit to the shelves, by Claude or by you |

## Stack

- TypeScript throughout: Next.js on Vercel or Fly, Postgres on Neon or Supabase,
  Drizzle for the schema.
- `@anthropic-ai/sdk`: streaming for the guide, structured outputs for the observer,
  architect and summariser, prompt caching on the stable prefix.
- `ts-fsrs` for scheduling.
- Sign-in with a passkey or an email link, for one user at first.
- Later, Pyodide in the browser for Python exercises that really run.

## From here to there

The chat skill keeps working throughout; you switch when the app is better.

1. **The core loop, for you.** Schema; import of the `learn/` topics (subskills become
   skills, reviews become FSRS cards, checks carry over); the planner; a session
   screen with guide and observer; Today; read-only shelves. Done when you'd rather
   use it than the chat for a week.
2. **Curriculum.** The subject builder (goal, outline, units expanded as you reach
   them), editable shelves, prerequisite repair, shared skills, confusable and
   covering links.
3. **Practice and people.** Exercises with ground truth, level-5 sheets with shared
   links, delayed re-tests and a view of what you've retained.
4. **Other learners, if you want them.** Accounts, privacy, who pays, a mentor view.

The chat skill could then become a second way in: an MCP server on the app would let
Claude chat and Claude Code tutor from the same record.

## Decisions to make

1. **Just you, or other people too, and when?** This decides sign-in, privacy and who
   pays. The draft assumes just you, built so others can join later.
2. **Budget.** Your own API key, at roughly $1–3 per hour of study, measured in the
   first week?
3. **One skill graph across subjects?** Recommended, because it lets subjects share
   what you know, but it makes the shelves editor harder.
4. **Stack.** TypeScript, Next.js and Postgres, unless you'd rather use something else.
5. **The chat skill's future.** Retire it once the app is better, or keep it as a
   second way in through an MCP server?
