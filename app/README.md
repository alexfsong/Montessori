# Montessori server

The record behind the tutor: a Next.js app on Vercel with Postgres on Neon (D26),
exposing an MCP connector (D27). The chat teaches; this server decides levels, reviews,
misconceptions and spending, and tells the chat what to do next.

Live: https://montessori-gilt.vercel.app

## Pieces

| Path | What it is |
|---|---|
| `src/app/api/mcp/[secret]/route.ts` | The MCP tools: `my_topics`, `start_session`, `record_check`, `end_session`, `create_topic`, `add_skills`, `import_topic`, `forget_topic` |
| `src/lib/service.ts` | What each tool does, and the directive it returns |
| `src/lib/rules.ts` | Level rule, FSRS reviews (ts-fsrs), misconception status, menu bars |
| `src/lib/retention.ts` | Delayed re-test report (D29), read at `/api/retention/<MCP_SECRET>`; `npm test` runs its tests |
| `src/lib/grader.ts` | The observer: re-grades a check on the API key when `REGRADE=on` |
| `src/lib/cost.ts` | Model-call costs and the hourly spending notice |
| `src/db/schema.ts` | Tables; migrations in `drizzle/` |

## Environment variables (Vercel, production)

| Name | What |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon, pooled and direct. Set. |
| `MCP_SECRET` | The last part of the connector address. Set. |
| `ANTHROPIC_API_KEY` | The web app's tutor spends it on every turn (D32), and `REGRADE=on` uses it. Add it yourself in Vercel, marked sensitive. |
| `REGRADE` | `on` to re-grade every chat check with the observer. Default off. |
| `SPEND_ALERT_PER_HOUR` | Dollars per hour before a notice. Default 10. |

## Sign-in (D31)

The browser pages use a passkey. Set `WEBAUTHN_RP_ID=montessori-gilt.vercel.app` and
`WEBAUTHN_ORIGIN=https://montessori-gilt.vercel.app` in Vercel **before** merging: a
production build without them refuses to sign anyone in. (Outside production they come
from the request host.)

- First time, or a new device, or a lost one: open `/setup`, enter `MCP_SECRET`, and
  register a passkey. Keep a spare. `/settings/security` lists and removes passkeys.
- Five wrong secrets in 15 minutes lock `/setup` until the window passes.
- Passkeys are tied to the domain. After a move, repeat `/setup` on the new host.
- Local dev: `localhost` works, with the same steps.

## The tutor page (D32)

Signed in, `/` lists your topics with a Continue button. Continue opens (or resumes) a
session at `/session/<id>`. Every message is saved before the model sees it, and every
reply when it completes, so a reload, a closed tab or another device shows the same
conversation. A reply that fails shows Retry; retrying never records an answer twice.

- An open session under 12 hours old is resumed; an older one is closed from its last
  checkpoint and a new one starts.
- The handover notes are checkpointed after graded answers and every 10 messages, so
  "Stop for today" is optional.
- The model sees the skill file, the start payload, a running summary and about the
  last 20k tokens; the saved transcript is never trimmed.
- The skill is copied into `src/generated/skill.ts` by `scripts/copy-skill.mjs` (run by
  `npm run build`). The copy is committed; a test fails if it drifts from the skill file.
- Expect about $1–3 an hour of API use. Needs `ANTHROPIC_API_KEY`.

## Connect Claude

The connector address is `https://montessori-gilt.vercel.app/api/mcp/<MCP_SECRET>`.
Anyone with it can read and change your record, so keep it private. To see the secret:
Vercel → montessori → Settings → Environment Variables → `MCP_SECRET`. It is stored as
sensitive, so if it can't be revealed, set a new one (32+ random characters) and
redeploy.

- **claude.ai:** Settings → Connectors → Add custom connector, paste the address. Upload
  `.claude/skills/montessori/` as a skill.
- **Claude Code:**
  ```bash
  claude mcp add --transport http montessori https://montessori-gilt.vercel.app/api/mcp/<MCP_SECRET>
  ```

## Develop

This Next.js (16.5) differs from older versions: read the guide in
`node_modules/next/dist/docs/` before changing app code.

```bash
npm install
```

```bash
npx tsc --noEmit
```

`npm run try` runs the built app end to end in a real browser, with a throwaway local Postgres and a scripted model
(needs the Postgres server binaries and Chrome). Run it after any change to a page, a session route or sign-in.

`npm run build` migrates the database first (`drizzle-kit migrate`), so deploys
migrate Neon; preview builds on Vercel skip that. Use `npm run build:local` to build without it. After changing the
schema, run `npx drizzle-kit generate` and commit the new migration.

## Deploy

Merging to `main` deploys, once the repo is connected in Vercel (Settings → Git, with
Root Directory `app`). `vercel.json` turns deployments off for every other branch, so
unmerged work never reaches the live site or its database. A failed build leaves the
last good deployment live. A new environment variable needs a new deployment: Vercel →
Deployments → the latest one → Redeploy.

By hand, from the repo root (not this folder, once Root Directory is `app`):
`vercel deploy --prod`.
