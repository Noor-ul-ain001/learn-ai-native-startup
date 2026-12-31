# Deploying Ledger Desk

**Nothing is deployed for customers.** My rule (decision log, 2026-12-20): at least 3 of 10 new owners pay first. I approve every deploy.

| Copy | Command | Database | Who uses it |
| --- | --- | --- | --- |
| `ledger-desk-dev` | `npx cf deploy` | Neon `dev` | Me. Already deployed, with a made-up shop |
| `ledger-desk-staging` | `npx cf deploy --mode staging`; the first time, `scripts/first-deploy-staging.ts` | Its own database, `ledger_desk_staging`, on the Neon `dev` branch | Me, before each release. First deployed 2026-12-31 |
| `ledger-desk-prod` | `npx cf deploy --mode prod` | Neon `production` | Pilot shops. Not created yet |

Each copy has its own name, objects, queue, Workflow, secrets and database. Two copies can't share a database: the sign-in keys in it are encrypted with one copy's secret. Staging has no schedules, so the month's close and the re-sending of stuck notices don't start by themselves there.

## Before the first production deploy

- [ ] The payment test is passed, or I have changed that decision in the log.
- [ ] A lawyer has read the privacy notice, the pilot terms and `data-permission.md`.
- [ ] Sections 3 and 4 of `security-review.md` are filled in, and A2, A3 and A6 are settled.
- [ ] The red team has run and its failures are fixed.
- [ ] Cron triggers: the account's 5 free ones are used. Without a slot, the close doesn't start by itself on the 1st and stuck notices aren't re-sent. Free one, or pay for Workers.
- [ ] The queue `ledger-desk-prod-outbox` and its `-dlq` exist.

## Each release, in this order

1. `npm run typecheck`, then `npm test`. Everything passes.
2. **Database first, then code.** The new code needs the new tables; the old code ignores them.
   - `node --env-file=<file> --import tsx scripts/migrate-step20.ts` (sign-in, now with the `rateLimit` table)
   - `node --env-file=<file> --import tsx scripts/migrate-platform.ts` (the books, events, usage, feedback)
   - Each copy has its own git-ignored env file. I check which database it names before I run it.
3. Deploy to staging. Sign in as a made-up shop, open a review, reject one, approve one. Then run the wall check in step 5 on staging too.
   If the release changes who handles data, what is kept or how people sign in, change `../../docs/security/` in the same commit.
4. Deploy to production.
5. `node --import tsx scripts/check-walls-live.ts https://<worker address>`. It makes two shops of its own and checks 11 things: each opens its own list, and neither can open, name, list or enter the other. All 11 must pass, or no real shop comes in. It covers the web door only; the connector, WhatsApp and page photos are covered by `npm test`, not on the live copy. Delete its two shops afterwards with `scripts/delete-company.ts`. Never open a real shop to check.
6. Watch the logs for `worker_error`, `usage_not_recorded` and `close_ended` for a day.

**Going back:** `npx cf workers versions list`, then deploy the earlier version. The tables stay; none of these migrations removes anything.

## Secrets

I type each value in my own terminal, once for each copy. Never the same value in two copies.

```text
cf workers secrets update DATABASE_URL
cf workers secrets update SESSION_SECRET
cf workers secrets update LINK_SECRET
cf workers secrets update WEBHOOK_SECRET
cf workers secrets update BETTER_AUTH_SECRET
cf workers secrets update PHONE_HASH_SECRET
cf workers secrets update OPENROUTER_API_KEY
cf workers secrets update WHATSAPP_APP_SECRET
cf workers secrets update WHATSAPP_VERIFY_TOKEN
cf workers secrets update WHATSAPP_TOKEN
```

Check that the command names the right copy before pasting. Changing `PHONE_HASH_SECRET` later unlinks every phone.
