# Ledger Desk product

The one codebase the company runs. Read `../CLAUDE.md` first: its rules (no commits or pushes, no personal or customer data, no keys in files, no invented evidence) apply here too.

## Status (2026-12-21)

**Learning code only.** Until at least 3 of 10 new owners pay (decision log, 2026-12-20 and 2026-12-21), everything here is local, uses made-up data, and is never deployed for customers. If any of it is about to be shown to an owner or used with real data, stop and ask: that is the MVP build, and it waits.

## Stack and pinned versions

- TypeScript strict, Node 24 (26 also works locally), Vitest in Cloudflare's Workers pool, Promptfoo for evals.
- The Cloudflare CLI (`cf`) with a typed `cloudflare.config.ts`; Durable Objects declared with `exports.durableObject`.
- `agents` 0.35.x with `@earendil-works/pi-durable` 1.8.x and `@earendil-works/pi-ai` 1.8.x. Move them together: `agents` 0.34.x supports Pi 1.6 only. Newer releases exist; don't upgrade without the founder's decision.
- `@openai/agents` 0.23.x, for the step 16 comparison only.
- Zod 4: one schema for every tool input and output.

## Rules

- **Read `node_modules/@earendil-works/pi-durable/README.md` before using any Pi API.** Never guess an API; if the docs don't say, ask.
- Pi 1.8's SQLite storage migrates to a new schema the first time it opens, one way. Never move a worker with stored conversations between Pi versions except on a dev branch first.
- Tools with side effects save their idempotency key with `api.memo()` before any outside call.
- Keys, tokens and passwords never go in files or in the chat. Local values go in `.dev.vars` (git-ignored); the founder sets each secret in their own terminal.
- The company always comes from the signed-in user, never from tool input, a document or the model.
- Tests use synthetic data and recorded model answers; no key in any test.
- Write the tests first; a task isn't done until its tests pass. Deploy only when the founder approves.
- Ask before creating any cloud resource (Cloudflare, Neon).

## Commands

- `npm test`: the tests, inside the Workers runtime.
- `npm run typecheck`: types.
- `npm run dev`: run locally.
