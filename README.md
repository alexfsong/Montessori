# Montessori

A personal learning system built on a Socratic tutor that runs inside Claude.

You learn by talking to the tutor, the same way as with Jane Street's
[`socratic-tutor`](upstream/socratic-tutor/SKILL.md) skill. What this project adds
works out of sight: a learner model that persists between sessions, reviews spaced
across days, a teaching method matched to the kind of knowledge, and a quiet
dashboard that shows where you stand. At 4/5 it sends you to explain what you know
to a real person.

**Design rule:** the learner sees a conversation. Everything else stays hidden unless
they go looking for it.

## Status

The MVP is built. The dashboard is live (private):
https://claude.ai/artifact/DQZCBZCGpXTDq5WC7wCxmJ

## Start a session

- **Claude Code, in this repo:** say *"Montessori: today's session for Kubernetes"*,
  or *"Montessori: teach me <topic>"*. The skill is in `.claude/skills/montessori/`.
- **claude.ai chat:** upload `.claude/skills/montessori/` as a skill, keep the Claude
  artifacts connector on, and say the same.

## Layout

| Path | What it is |
|---|---|
| `.claude/skills/montessori/SKILL.md` | The tutor |
| `dashboard/index.html` | Source of the dashboard artifact |
| `docs/mvp-spec.md` | What was built: pieces, data model, rules, acceptance checks |
| `docs/decisions.md` | Decisions made so far, and why |
| `docs/future-work.md` | Everything deliberately left out of the MVP |
| `docs/research.md` | The learning-science evidence behind the design |
| `upstream/` | Jane Street's original skill (MIT), kept unchanged as the baseline |

## Changing the dashboard

Edit `dashboard/index.html`, then republish it to the same artifact (slug
`64779c32-5ae8-4130-9557-4c0bb002f8dd`). Learner data lives in the artifact's
database, not in this repo.

## Credit

The tutoring core is Jane Street's `socratic-tutor` skill, from
[janestreet/agent_skills](https://github.com/janestreet/agent_skills) at commit `45a7e47`.
It is MIT licensed; see `upstream/LICENSE.md`.
