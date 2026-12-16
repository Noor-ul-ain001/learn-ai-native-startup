# Cleanup: step 5, the cloud in an afternoon

Everything this step created, and how I deleted it. I ran each deletion myself,
in my own terminal, from `venture/toolkit/cloud-afternoon`, and my co-founder
checked afterwards that it was gone.

**Not part of this step, not touched:** the `learn-mcp-step-11` to `-15`
Workers, KV namespaces and D1 databases (my Learn MCP bootcamp, kept until its
result is in), and my other Neon projects.

## Cloudflare

| # | Resource | How to delete | Checked gone |
| --- | --- | --- | --- |
| 1 | Worker `ledger-desk-toolkit` (with its versions, its `DATABASE_URL` secret and the `CompanyCounter` Durable Object) | `npx cf workers delete ledger-desk-toolkit` (try `--dry-run` first) | ✅ 15 Dec 2026: gone from the Workers list, and no `CompanyCounter` Durable Object namespace left; the five `learn-mcp-*` Workers and their namespaces untouched. (The CLI warned it couldn't check for Containers on the free plan; this Worker had none.) |
| 2 | Notification policy `academy-budget-5usd` (5 USD budget alert) | **Kept on purpose** (decision log, 15 Dec 2026): it holds no data and costs nothing, and it watches the whole account for the later steps. To remove it one day: `npx cf alerting policies delete <policy-id>` | Kept, enabled |

## Neon

| # | Resource | How to delete | Checked gone |
| --- | --- | --- | --- |
| 3 | Project `ledger-desk-toolkit-east` (us-east-2, id `tiny-lab-00345306`): table `notes`, roles `toolkit_worker` and `toolkit_owner`, 4 made-up rows | `npx neonctl projects delete tiny-lab-00345306`, or Neon console → project → Settings → Delete project | ✅ 15 Dec 2026: no `ledger-desk-toolkit*` project in the list; my other 14 projects untouched |
| 4 | Project `ledger-desk-toolkit` (us-west-2, id `quiet-king-74758495`), the first try, left behind when my connection couldn't reach us-west-2: 4 made-up rows | `npx neonctl projects delete quiet-king-74758495`, or the Neon console | ✅ 15 Dec 2026: gone, as above |

Deleting a project deletes its databases, roles and data with it.

## On my computer

| # | Resource | How to delete | Checked gone |
| --- | --- | --- | --- |
| 5 | `.dev.vars` (three connection strings, git-ignored) | Delete the file once the Neon projects are gone; its strings then point at nothing | ✅ 15 Dec 2026: deleted; only the placeholder `.dev.vars.example` remains |
| 6 | CLI logins (`cf`, `neonctl`) | Optional: `npx cf auth logout`, `npx neonctl auth logout`. Later steps need `cf` again | Kept logged in, for the next steps |

The code (`src/`, `migrations/`, `scripts/`, `test/`, `test-db/`) stays in the
repo as the record of what I built.
