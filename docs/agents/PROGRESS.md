# Progress

Agents and humans update this at the end of every session. Keep it short and current: replace stale lines rather than appending forever.

## Now
- Roadmap written with the owner (2026-12-17): north star, six goals, milestones in order. First milestone: checks agents can trust (`scripts/verify`).
- Research on method for the material and the person is merged (`docs/research-person.md`); its design changes were reviewed with the owner (D28).
- Tutor skill: two small edits from the research are on trial in the owner's own sessions (D28, 2026-12-22). claude.ai only gets them when the skill folder is uploaded again.
- `cd app && npm test` (tsx + node:test) covers the level, review and misconception rules (#9) and the re-test report (#13); `scripts/verify` runs it.
- Delayed re-test report (D29) at `/api/retention/<MCP_SECRET>`; live after the next deployment.
- Merging to `main` deploys (D30): Vercel is connected (root `app`, production branch `main`) and runs migrations in the build.
- Web app (#14, D31, D32) is live at montessori-gilt.vercel.app: passkey sign-in, saved conversations, the tutor page. The owner is trying it on a phone.
- New topic button (D33): the web app can start topics, not only continue them. Tried with a scripted model only; whether the real tutor runs a good diagnostic there is for the owner to judge.
- Look (2026-12-23): colors are tokens in `app/src/app/globals.css`, light and dark; use its classes, not inline styles. The tutor's
  Markdown is drawn by `markdown.tsx`. `npm run try` checks contrast in both modes and saves screenshots.

## Next up
- See the issues labeled `agent:ready`, and `docs/agents/ROADMAP.md`.
- Owner's verdict on the two skill edits (D28): keep or revert.

## Gotchas
- With `cacheComponents`, anything reading cookies must sit inside `<Suspense>`; the proxy file is `src/proxy.ts`. Lint reserves names starting `use` for hooks, so don't call helpers `useX`.
- (things that cost someone time, so they don't cost the next session time)
- `applyLevel` has no notion of turns or the "within 3 turns of being told" window; the caller passes `prompted`. Different-turns is not enforced in `rules.ts`.
- `scripts/verify` builds the app too. Route settings such as `export const dynamic` pass the type check but fail the build with `cacheComponents` (#13 did).
