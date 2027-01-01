# Debt audit (step 28)

Read by my co-founder on 2026-12-23. No customer has used the product, so "effect at 10x" is reasoning, not a measurement.

| # | Finding | Where | Effect at 10x | State |
| --- | --- | --- | --- | --- |
| D1 | One shop's failure stopped the month-end start for every shop after it | the cron and queue consumer in `src/index.ts` | One broken shop delays everyone's close | Fixed, tested |
| D2 | "Today" was UTC. From midnight to 5 a.m. in Pakistan it was yesterday | customer door, MCP server | Late-night pages land on the wrong day | Fixed, tested |
| D3 | Downloading a WhatsApp photo had no time limit, no status check and no size cap | `src/channels/media.ts` | Stuck requests, memory errors | Fixed, tested |
| D4 | Without a model key, a page was recorded as read and empty | `src/extraction.ts`, `src/worker/ledger-worker.ts` | A day's udhaar silently lost | Fixed, tested |
| D5 | Every statement started from an opening balance of 0 | `src/tools/months.ts` | Wrong totals from the second month | Fixed in step 26, tested |
| D6 | A new customer could get an account code already in use | `src/tools/days.ts` | Two people's udhaar joined | Fixed in step 26, tested |
| D7 | Three frequent lookups had no index | entries, outbox, case records | Slow months | Indexes added |
| D8 | WhatsApp said "Received. I am working on it." to written messages it can't act on | `src/index.ts` | Owners wait for nothing | Now says it can't answer written messages yet |
| D9 | The WhatsApp photo is read inside the webhook (up to 120 s) | `src/index.ts` | Meta gives up and resends | Fixed 2027-01-01, tested. Not deployed |
| D10 | Each request opens two database connections, plus Better Auth's own load | `src/customer-door.ts` | The connection limit is reached first | Fixed 2027-01-01: both go through Neon's pooler, which shares them. Not deployed |
| D11 | The standalone chat worker runs on a scripted model with made-up books in memory | `src/worker/ledger-worker.ts` | Face 1 doesn't serve real shops yet | Open |
| D12 | The step 16 learning workers are still exported | `src/index.ts` | More to deploy and to secure | Open |
| D13 | Tool choice scored 14 of 20; my target is 18. The questions don't cover the newer tools | `evals/tool-selection.jsonl` | Wrong tool, wrong answer | Partly fixed 2027-01-01, still open. The 20 questions score 18 (recorded 2026-12-23 on Groq). The newer tools are covered by the connector's 48 questions: 42 right, but only 3 of the 6 held-out ones. The model never picked `start_close`; `close_month` now answers by naming it, tested. Likely cause: the name `close_month` draws every "close" request. `evals/finish-close.patch` renames it to `finish_close` for the chat apps and adds 6 held-out questions; its 33 tests passed, but the model hasn't been asked, because the free model's 50 questions a day were used up on 2027-01-01. Apply it and measure before keeping it |
| D14 | The migration over HTTPS isn't one transaction | `scripts/migrate-platform.ts` | A failed run leaves a half-made schema; access is denied, not opened | Fixed 2027-01-01, tested on a local Postgres, not run on Neon |
| D15 | The crons aren't updated on the deployed dev Worker (the free plan's limit of five) | Cloudflare | Outbox and webhooks aren't swept there | Open. Both deploys of 2027-01-01 were refused their schedules. I chose to free old ones; the command line doesn't show which Workers hold the five, so I look in the dashboard. I put it before the pilot (2027-01-01). Which schedule to free, or paying for the plan, is not decided |
| D16 | The status in `CLAUDE.md` is out of date: a dev Worker with a made-up shop is deployed | `CLAUDE.md` | A new session starts from a wrong fact | Fixed 2027-01-01, after I put it before the pilot |
| D17 | A page stored but not yet read when the server stopped was called a duplicate on the next try, and never read. Found on 2027-01-01 while fixing D9 | `src/tools/days.ts` | A day's udhaar silently lost | Fixed 2027-01-01, tested |
