# Progress

Agents and humans update this at the end of every session. Keep it short and current: replace stale lines rather than appending forever.

## Now
- Roadmap written with the owner (2026-12-17): north star, six goals, milestones in order. First milestone: checks agents can trust (`scripts/verify`).
- Research on method for the material and the person is merged (`docs/research-person.md`); its design changes were reviewed with the owner (D28).
- Tutor skill: two small edits from the research are on trial in the owner's own sessions (D28, 2026-12-22). claude.ai only gets them when the skill folder is uploaded again.
- `cd app && npm test` (tsx + node:test) covers the level, review and misconception rules (#9) and the re-test report (#13); `scripts/verify` runs it.
- Delayed re-test report (D29) at `/api/retention/<MCP_SECRET>`; live after the next deployment.
- Merging to `main` deploys (D30) once the owner connects the repo in Vercel. Until then the live site is the 2026-12-08 version.

- Passkey sign-in (D31, issue #14 slice 1) is in a PR. Needs `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` in Vercel before merging. Slice 2 (tutor page, saved conversation) is specced on #14 and still needs its own issue.

- Web app (#14, branch `claude/milestone-14-web-app`): sign-in, saved conversations and the tutor page are built, PR pending owner's try-out. Needs `WEBAUTHN_*` and `ANTHROPIC_API_KEY` in Vercel before merge (D31, D32).
  Session routes share `route-guard.ts` (tested); route-level DB flow still needs the owner's try-out.

## Next up
- See the issues labeled `agent:ready`, and `docs/agents/ROADMAP.md`.
- Owner's verdict on the two skill edits (D28): keep or revert.

## Gotchas
- With `cacheComponents`, anything reading cookies must sit inside `<Suspense>`; the proxy file is `src/proxy.ts`. Lint reserves names starting `use` for hooks, so don't call helpers `useX`.
- (things that cost someone time, so they don't cost the next session time)
- `applyLevel` has no notion of turns or the "within 3 turns of being told" window; the caller passes `prompted`. Different-turns is not enforced in `rules.ts`.
- `scripts/verify` builds the app too. Route settings such as `export const dynamic` pass the type check but fail the build with `cacheComponents` (#13 did).
