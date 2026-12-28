Done when: every worker has a contract that code enforces; models are chosen by data class, with fallbacks inside the policy; each call is charged to one worker and one shop; other software can use the product by key and webhook; the model trial is run and I chose from it; and my decisions, grades, practice score and reflection are here and the work is tagged `step-29-done`.

# Step 29 notes: The Worker Platform

**Written by my co-founder on 2026-12-23, waiting for my review.** The model trial hasn't run and AI Gateway is off.

## What was built

- Three workers with contracts, and a switch for each shop's owner.
- A model policy. **With real data, no model may read a page today.** I have to choose one.
- API keys, a public API (`docs/openapi.json`, made from the tools themselves) and one signed webhook.
- Limits: 60 calls a minute for each key, 30 pages a day for each shop.
- A routing report in `scripts/weekly-report.ts`. Its only run used made-up rows.

## Tests

`test/platform/control-plane.test.ts`: tools outside a contract, suspended and retired workers, models and fallbacks, keys, limits, webhooks, and the other shop shut out of each. These were written after the code, so I never saw them fail first.

Passed on 2026-12-23 (as part of 160 tests in 21 files, then again in a 37-test run of the platform and deletion suites). `npm run typecheck`: no type errors in 194 files. `scripts/migrate-platform.ts` ran on the Neon dev branch that day: `workers`, `limits`, `api_keys`, `webhooks`, `usage` and the other platform tables are ready, with forced row-level security.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

- Review `docs/platform-policy.md`.
- Choose a model for real pages (`venture/docs/model-trial.md`), and decide on AI Gateway.
- The standalone worker keeps its rows in memory, like its books.
- Practice score and reflection, commit, tag `step-29-done`, push.
