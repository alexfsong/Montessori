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
| `ANTHROPIC_API_KEY` | Only needed for `REGRADE=on`. Add it yourself in Vercel, marked sensitive. |
| `REGRADE` | `on` to re-grade every chat check with the observer. Default off. |
| `SPEND_ALERT_PER_HOUR` | Dollars per hour before a notice. Default 10. |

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

`npm run build` migrates the database first (`drizzle-kit migrate`), so deploys
migrate Neon. Use `npm run build:local` to build without it. After changing the
schema, run `npx drizzle-kit generate` and commit the new migration.

Deploy from this folder with `vercel deploy --prod`.
