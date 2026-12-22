# Decisions

Append-only. One entry per decision someone might later question.

## YYYY-MM-DD: Title
- **Decision:**
- **Why:**
- **Alternatives considered:**

## 2026-12-22: Passkey sign-in, set up with MCP_SECRET (D31)
- **Decision:** `@simplewebauthn` passkeys; `/setup` needs `MCP_SECRET` and a 5-in-15-minutes throttle; login sessions store only a token hash; auth logic is pure behind an `AuthStore` so tests need no database.
- **Why:** owner asked for a real sign-in with no new credential or email provider (issue #14).
- **Alternatives considered:** email link (needs a provider), password (weak new secret), hand-written WebAuthn (easy to get wrong), secret-URL cookie (owner rejected).

## 2026-12-22: Saved conversation and bounded context for the web app (D32)
- **Decision:** `turns` and `tool_runs` tables; one model as guide and observer; checkpoint summariser; 20k-token window; no token streaming yet.
- **Why:** the owner won't redo learning; retries must not double-record (issue #14).
- **Alternatives considered:** browser-only transcript (owner rejected), separate observer and planner (later slice), streaming now (harder retry and resume).
