# Progress

Agents and humans update this at the end of every session. Keep it short and current: replace stale lines rather than appending forever.

## Now
- Roadmap written with the owner (2026-12-17): north star, six goals, milestones in order. First milestone: checks agents can trust (`scripts/verify`).
- Research on method for the material and the person is merged (`docs/research-person.md`); its design changes were reviewed with the owner (D28).
- Tutor skill: two small edits from the research are on trial in the owner's own sessions (D28, 2026-12-22). claude.ai only gets them when the skill folder is uploaded again.
- `cd app && npm test` runs 19 unit tests for `app/src/lib/rules.ts` (issue #9); `scripts/verify` runs them.

## Next up
- See the issues labeled `agent:ready`, and `docs/agents/ROADMAP.md`.
- Owner's verdict on the two skill edits (D28): keep or revert.

## Gotchas
- (things that cost someone time, so they don't cost the next session time)
- App tests use `node --test` on `.ts` files (Node 22.18+/24 strips types). Test imports need the `.ts` extension, hence `allowImportingTsExtensions` in `app/tsconfig.json`.
- `applyLevel` has no notion of turns or the "within 3 turns of being told" window; the caller passes `prompted`. Different-turns is not enforced in `rules.ts`.
