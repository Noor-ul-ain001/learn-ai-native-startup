# cloud-afternoon (step 5 toolkit)

A small Cloudflare Worker, `ledger-desk-toolkit`, built to learn the stack and
tenant isolation before the real product. It was deployed, checked and then
deleted (`CLEANUP.md`); the code stays as the record. Notes, evidence and
decisions: `step-05-the-cloud-in-an-afternoon/NOTES.md` and
`venture/docs/decision-log.md`.

| Route | What it does |
| --- | --- |
| `/hello` | Answers, to show the Worker runs |
| `/count/<company>` | Increments the Durable Object named `company:<company>`: one counter per company |
| `/rows` | Reads Neon's `notes` table as the company in the `x-test-company` header, inside one transaction |

**Toolkit only:** the company comes from the URL or a header, which any caller
can set. From step 20, the company always comes from the signed-in user.

## The database wall

- `migrations/0001_notes.sql`: `notes(company_id, body)`, row-level security
  enabled and forced, policy `notes_company_isolation` (USING and WITH CHECK on
  `current_setting('app.company_id', true)`), role `toolkit_worker` (SELECT and
  INSERT only).
- `migrations/0002_seed.sql`: two made-up shops, two rows each.
- `migrations/0003_table_owner.sql`: the table's owner becomes `toolkit_owner`,
  with no BYPASSRLS, so FORCE has someone to apply to (Neon's project owner has
  BYPASSRLS and skips every policy).

Roles: `neondb_owner` runs migrations only; `toolkit_worker` is the only role
the Worker uses; `toolkit_owner` is used only by the tests.

## Running it

Needs a Neon project and `.dev.vars` (copy `.dev.vars.example`, fill in
`DATABASE_URL_OWNER` only).

| Command | What it does |
| --- | --- |
| `npm run migrate` | Runs the migrations, gives both login roles new passwords and writes their connection strings to `.dev.vars` (never printed) |
| `npm test` | Worker tests, in the Workers runtime, no database |
| `npm run test:rls` | The wall, against the real database: 4 tests, each as `toolkit_worker` and as `toolkit_owner` |
| `node scripts/rls-switch.mjs status \| force-off \| force-on \| disable \| enable` | Switches RLS to show the tests failing; always end with `enable`, `force-on`, `status` |
| `npm run typecheck` | Types |
| `npx cf dev` / `npx cf deploy` | Run locally / deploy (a new Worker's secret goes in with `--secrets-file`) |

Local scripts and `test:rls` connect with `pg` on port 5432
(`scripts/db.mjs`); the Worker uses Neon's HTTP driver.
