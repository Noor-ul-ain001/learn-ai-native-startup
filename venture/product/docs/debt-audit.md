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
| D9 | The WhatsApp photo is read inside the webhook (up to 120 s) | `src/index.ts` | Meta gives up and resends | Open |
| D10 | Each request opens two database connections, plus Better Auth's own load | `src/customer-door.ts` | The connection limit is reached first | Open |
| D11 | The standalone chat worker runs on a scripted model with made-up books in memory | `src/worker/ledger-worker.ts` | Face 1 doesn't serve real shops yet | Open |
| D12 | The step 16 learning workers are still exported | `src/index.ts` | More to deploy and to secure | Open |
| D13 | Tool choice scored 14 of 20; my target is 18. The questions don't cover the newer tools | `evals/tool-selection.jsonl` | Wrong tool, wrong answer | Open |
| D14 | The migration over HTTPS isn't one transaction | `scripts/migrate-platform.ts` | A failed run leaves a half-made schema; access is denied, not opened | Open |
| D15 | The crons aren't updated on the deployed dev Worker (the free plan's limit of five) | Cloudflare | Outbox and webhooks aren't swept there | Open, needs my decision |
| D16 | The status in `CLAUDE.md` is out of date: a dev Worker with a made-up shop is deployed | `CLAUDE.md` | A new session starts from a wrong fact | Open, needs my yes |
