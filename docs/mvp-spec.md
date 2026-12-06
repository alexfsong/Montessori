# MVP spec

Status: **v2, built** (2026-12-06). v1 put a dashboard in charge; v2 makes the chat the
whole interface and the page a read-only mirror (D15). This describes what exists, so
later work can change it deliberately. The reasons behind each choice are in
`decisions.md`.

## The pieces

| Piece | Where | What it does |
|---|---|---|
| Tutor | `.claude/skills/montessori/SKILL.md` | Upstream `socratic-tutor`, plus memory, a topic menu, teaching matched to the material, unannounced reviews, level 5 with a real person |
| Learner model | Database of the Montessori artifact, collection `learn` | One document per topic, one log per session |
| Progress page | `page/index.html`, published as the Montessori artifact | Read-only: each topic as a felt mat of bead rows, and the words to say to pick it up |

Page: https://claude.ai/artifact/DQZCBZCGpXTDq5WC7wCxmJ
(slug `64779c32-5ae8-4130-9557-4c0bb002f8dd`, private to its owner)

## What the learner sees

**In chat**

- "/montessori", "my topics" or a bare "continue": a menu of topics, most recent first,
  each with a 20-cell bar, its overall percentage and when it was last studied. Then
  "Which one, or what would you like to learn instead?" With one topic, "continue"
  goes straight in.
- "continue Kubernetes": at most one line, then the first question, usually a due
  review in fresh wording.
- "teach me X": one question about what it's for, only if that's unclear, then the
  upstream flow (subskills, diagnostic, skill map), ending with "You can stop anytime.
  Next time, just say 'continue <topic>'."
- The skill map, when a level changes or on "show progress".
- At 4/5, once, a short brief to explain the subskill to a real person; in a later
  session, one question about how it went.

**On the page**

- One mat per topic, most recent first: title, overall percentage, "Last studied …",
  a bead row per subskill with "next" on the current one, and "To pick it up, tell
  Claude “continue <topic>”" with a Copy button.
- An empty dashed mat that says how to start something new.
- Beads earned since that browser last showed the page drop into place.

**Never, anywhere:** kinds of knowledge, targets, the review schedule, misconceptions,
logs, or talk of saving (D17).

## Data model

Collection `learn`; the full schema is in the skill, section "Memory".

| Document | Contents |
|---|---|
| `t-<slug>` | `type: "topic"`, title, goal, dates, `sessions`, `focus`, subskills (name, order, kind, level, target, note), misconceptions, reviews, level-5 briefs (`people`), `later`, handover `notes`, `done` |
| `log-<slug>-<NNNN>` | `type: "log"`, one per session: each graded check with question, answer, verdict, whether it was prompted, inferred confidence, and its review item |

- The tutor writes at checkpoints, one `db_write` each: the end of the diagnostic, a
  level or misconception change, every ~5 graded answers, a level-5 brief or report,
  and stopping. It creates documents with `set` and changes them with `merge` and
  `ifVersion`.
- Logs are numbered by the topic's `sessions` counter, so two sessions on one day
  never collide and the tutor never has to list logs.
- Rules: the root is read and written at `admin`, so only the owner (and any invited
  Editor) sees anything. The page never writes.

## Rules the tutor applies

- **Levels:** up only after 2+ correct checks on different turns, at least one
  unprompted (not within 3 turns of being told). Overall = sum of levels / (5 ×
  subskills), rounded down.
- **Reviews:** boxes 0–5 wait 1, 3, 7, 14, 30 and 60 days. A pass moves up a box. A
  fail goes back to box 0, due tomorrow, and a subskill loses a level. Up to 5 due
  items a session, the first question of a returning session among them, never
  announced.
- **Misconceptions:** recorded when the same wrong idea shows up twice or in two
  subskills; resolved after two correct unprompted checks on different days.
- **Level 5:** a real person first (D8, D18), then one edge-case question.

## Using it

- **Claude Code with this repo** (on your machine or on the web): say "continue
  Kubernetes", "my topics" or "teach me …". The skill loads from
  `.claude/skills/montessori/`, and `CLAUDE.md` routes learning requests to it.
- **claude.ai:** upload `.claude/skills/montessori/` as a skill and keep the Claude
  artifacts connector on, since the tutor needs its database tools. Then say the same.
- Without the database tools the tutor still teaches, without memory; "save state"
  and "resume from:" carry a topic between chats.

## Acceptance checks

- [x] The page renders with no script errors and no sideways scroll at 390, 720 and
  1200 px, light and dark, with no database and with 1, 2 and 3 topics (a local copy
  with sample data). Text contrast is at least 4.5:1, bead and button edges at least
  3:1.
- [x] A topic title containing markup shows as plain text.
- [x] Beads earned since the last visit animate, and Copy copies "continue <topic>".
- [x] Kubernetes is migrated to `learn/`; the tutor's query returns it, and the same
  query at Contributor level returns nothing.
- [ ] A live session: menu, pick, a due review as the first question; checkpoints
  update the topic and create `log-kubernetes-0002`; the open page updates.
- [ ] A new topic from "teach me": the goal question only when needed, diagnostic,
  the topic created, the closing line.
- [ ] After two weeks of use, compare a delayed re-test with the levels shown.
