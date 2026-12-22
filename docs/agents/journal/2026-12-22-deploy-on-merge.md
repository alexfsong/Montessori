# 2026-12-22: deploy on merge

- Found that production was a manual deployment from 2026-12-08; nothing merged since was live.
- Added `app/vercel.json` (only `main` deploys) and made preview builds skip the migration (D30).
- `main` didn't build: the re-test route (#13) exported `dynamic`, which `cacheComponents` rejects. Removed it; the route is still rendered per request.
- Added the build to `scripts/verify`, with the owner's OK, so this can't pass again.
- Next: the owner connects the repo in Vercel with Root Directory `app`, then checks `/api/retention/<MCP_SECRET>` answers.
