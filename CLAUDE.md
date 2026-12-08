# Montessori

A personal learning system: a Socratic tutor skill (`.claude/skills/montessori/`) and a
read-only progress page published as a Claude artifact.

## When the user wants to learn

"continue <topic>", "teach me X", "quiz me", "my topics", "/montessori", "what was I
learning?": use the montessori skill and nothing else. Don't read, edit or mention
the repo, and don't explain the system. The conversation is the product.

## When the user wants to change Montessori

- Read `docs/decisions.md` first. Record each new decision there, newest last; to
  reverse one, add an entry that supersedes it.
- `docs/future-work.md` holds what was deliberately left out, `docs/mvp-spec.md`
  what exists now, `docs/research.md` the evidence, and `docs/web-app.md` the design
  for the web app that comes next.
- `app/` is the server (see `app/README.md`). Never commit `.env*` or print database
  URLs or `MCP_SECRET`.
- The old page source is `page/index.html`. Publish it with `publish_files` to the
  existing artifact (slug `64779c32-5ae8-4130-9557-4c0bb002f8dd`) as `index.html`.
  Its database rule lets only the owner read and write; keep it that way.
- Learner data lives in the server's Neon database (the artifact's `learn` collection
  holds the pre-D27 copy), never in this repo.
- `upstream/` is Jane Street's original skill, kept unchanged as the baseline.
