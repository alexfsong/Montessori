# Montessori

A personal learning system: a Socratic tutor that runs inside Claude and remembers you
between conversations.

You learn by talking to it, the same way as with Jane Street's
[`socratic-tutor`](upstream/socratic-tutor/SKILL.md) skill. What this project adds
stays out of sight: progress that carries over between chats, reviews spaced across
days and slipped in as ordinary questions, and teaching matched to the material. At
4/5 it sends you to explain what you know to a real person.

## Use it

Say to Claude:

- **"continue Kubernetes"** to pick a topic up where you left off
- **"my topics"** (or `/montessori`) to see what you're learning and choose
- **"teach me how DNS works"** to start something new

That works in Claude Code with this repo open, where the skill loads from
`.claude/skills/montessori/`, or on claude.ai with that folder uploaded as a skill.
Either way the Montessori connector keeps your record; see `app/README.md` to connect
it.

The progress page (private) shows where you are, and nothing else:
https://claude.ai/artifact/DQZCBZCGpXTDq5WC7wCxmJ

## Layout

| Path | What it is |
|---|---|
| `.claude/skills/montessori/SKILL.md` | The tutor |
| `app/` | The server that keeps the record: MCP connector, Next.js on Vercel, Postgres on Neon |
| `page/index.html` | Source of the old progress page |
| `CLAUDE.md` | How Claude should treat this repo |
| `docs/decisions.md` | Decisions so far, and why |
| `docs/mvp-spec.md` | What exists: pieces, data model, rules, checks |
| `docs/future-work.md` | What was left out, including what v1 tried and cut |
| `docs/web-app.md` | Design for the Montessori web app, with a link to clickable screens |
| `docs/research.md` | The learning-science evidence behind the design |
| `upstream/` | Jane Street's original skill (MIT), kept unchanged as the baseline |

Learner data lives in the server's database, never in this repo.

## Credit

The tutoring core is Jane Street's `socratic-tutor` skill, from
[janestreet/agent_skills](https://github.com/janestreet/agent_skills) at commit `45a7e47`.
It is MIT licensed; see `upstream/LICENSE.md`.
