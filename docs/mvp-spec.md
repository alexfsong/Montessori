# MVP spec

Status: **built** (2026-12-06). This describes what exists, so later work can change it
deliberately. The reasons behind each choice are in `decisions.md`.

## The pieces

| Piece | Where | What it does |
|---|---|---|
| Tutor | `.claude/skills/montessori/SKILL.md` | Upstream `socratic-tutor`, plus memory, method by kind of knowledge, hidden reviews, level 5 with a real person |
| Learner model | Database of the Montessori artifact | Topics, levels, misconceptions, review schedule, daily logs of graded checks |
| Dashboard | `dashboard/index.html`, published as the Montessori artifact | Skill map as bead bars, today's reviews, watch-for list, explain-it-to-someone card |

Dashboard: https://claude.ai/artifact/DQZCBZCGpXTDq5WC7wCxmJ
(slug `64779c32-5ae8-4130-9557-4c0bb002f8dd`, private to its owner)

## What the learner sees

1. **In Claude:** a conversation, as with the upstream skill. The skill map appears only
   when a level changes or on "show progress". Reviews arrive as ordinary questions.
   The only new things are a short brief at 4/5 to explain a subskill to a real person,
   and the "dashboard" command.
2. **On the dashboard:**
   - **The mat:** one bead bar per subskill. Gold beads are earned, hollow beads are
     still to earn, faint beads are past the target, and faded gold means a review is
     overdue. Click a row to see the checks behind its level and to ask for a re-test.
   - **Today:** the number of reviews due, the next new material, and a "Copy start
     message" button to paste into Claude.
   - **Watch for:** open misconceptions, most frequent first.
   - **Explain it to someone:** the level-5 brief, and a box for "what did they ask that
     you couldn't answer?"
   - **Where you are:** what has been covered and what is next.

## Data model

All documents live in the learner's private collection `data/users/<uid>`. The full
schema is in the skill (section "Memory: the learner model"). In short:

| Document | Written by | Contents |
|---|---|---|
| `profile` | tutor | active topic, settings (all extras off) |
| `t-<slug>` | tutor | subskills, misconceptions, reviews, people briefs, notes, history |
| `log-<slug>-<YYYYMMDD>` | tutor | that day's graded checks: question, answer, verdict, prompted, inferred confidence |
| `inbox` | dashboard | disputes and "I explained it" reports; the tutor clears them after processing |

Database rules: the root is closed to anyone below Editor, and each person's
`data/users/<id>` subtree is theirs alone. The dashboard never writes topic documents
(D14).

## Rules the tutor applies

- **Levels:** up to N after 2+ correct checks on different turns, at least one
  unprompted (not within 3 turns of being told). Overall = sum of levels / (5 ×
  subskills), never rounded up.
- **Reviews:** a ladder of 1, 3, 7, 14, 30, 60 days. A pass moves one step up; a lapse
  goes back to the start, and a failed subskill review costs one level.
- **Level 5:** only after the learner reports explaining it to a real person, then
  handles one edge-case question.

## Seed data

The database was seeded with the pilot Kubernetes topic from its saved-state block:
20/40, focus on Services & networking, six misconceptions, 13 review items (5 due on
2026-12-06), and one level-5 brief for Deployments. Individual checks from the pilot
weren't recorded, so its log is marked `imported`.

## Using it

- **Claude Code in this repo:** the skill loads from `.claude/skills/montessori/`.
  Say "Montessori: today's session for Kubernetes", or paste the dashboard's start
  message.
- **claude.ai chat:** upload `.claude/skills/montessori/` as a skill (Settings →
  Capabilities → Skills) and make sure the Claude artifacts connector is on, since the
  tutor needs its database tools.

## Acceptance checks

- [x] Dashboard renders the seeded topic with no script errors at 390, 720 and 1200px,
  light and dark (checked with a local copy of the data).
- [x] The database rules are declared and the seed is written to the owner's private subtree.
- [ ] A live session reads the topic, mixes in the 5 due reviews unannounced, and
  writes a log and level changes.
- [ ] A dispute and an "I explained it" sent from the dashboard are processed and
  cleared at the start of the next session.
- [ ] After two weeks of use, compare a delayed re-test with the levels on the mat.
