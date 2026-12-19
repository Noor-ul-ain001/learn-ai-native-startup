# Tiny worker (Ledger Desk, step 2)

One tool, one loop, two caps and a trace. It suggests an account for one bank line, from a made-up bakery's chart of accounts. It only suggests: it can't write to any books, and it runs only when started by hand.

| File | What it does |
|---|---|
| `src/tool.ts` | `lookupCategories`, the one read-only tool, and the made-up chart of accounts |
| `src/worker.ts` | The loop: stops on the model's answer, after 5 turns, or once the run passes 5 cents |
| `src/run.ts` | The only file that calls the network (OpenRouter). Writes `trace.json` |
| `test/` | Tests that replay recorded answers: no key, no network, no cost |
| `provider.ts`, `src/endpoints.ts`, `prices.ts` | Step 6: the worker as a Promptfoo provider, on OpenRouter or Groq, with each model's price |
| `assertions/category-check.mjs` | Step 6: the code check on the category |
| `judge-provider.mjs` | Step 6: the judge for the reason (Claude Haiku via `claude -p`) |
| `scripts/` | Step 6: run, retry, regrade, merge and report the eval |

## Run it once

1. Copy `.env.example` to `.env` and put your OpenRouter key in it. `.env` is git-ignored: never commit it.
2. `npm install`, then:

```
npm start -- "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' and say why"
```

It prints why it stopped, the call count and the cost, and writes each call's tokens, cost and time to `trace.json`.

## Test it with no key

```
npm test
npm run typecheck
```

## Re-record the fixture

Setting `RECORD` to a file path saves the model's answers (only the fields the loop reads) so the tests can replay them:

- Git Bash: `RECORD=test/fixtures/real-run.json npm start -- "<task>"`
- PowerShell: `$env:RECORD="test/fixtures/real-run.json"; npm start -- "<task>"`, then `Remove-Item Env:RECORD`

Re-recording replaces the fixture, so run the tests afterwards: the real-run tests expect the model to call `lookupCategories` with `{"type":"expense"}` and then answer.

## Measure it (step 6)

The golden set is `golden/cases.jsonl`: 25 cases, 20 main (c01-c20) and 5 held out (c21-c25) since 2026-12-18. Edit only that file, then `node scripts/sync-cases.mjs`: it rewrites `golden/cases.eval.jsonl` (the 20 main cases), `golden/cases.heldout.jsonl` (the 5 held out) and `golden/cases.promptfoo.jsonl` (all 25).

Three models, each run on its own (`promptfooconfig.yaml` reads `cases.eval.jsonl`, `promptfooconfig.heldout.yaml` reads `cases.heldout.jsonl`):

| | Model | Provider | Free limit |
|---|---|---|---|
| A | `nvidia/nemotron-3-ultra-550b-a55b:free` | OpenRouter | about 50 requests a day |
| B | `openai/gpt-oss-120b` | Groq (`api: groq`, `GROQ_API_KEY` in `.env`) | 100 requests a day |
| C | `openai/gpt-oss-20b` | Groq | its own 100 requests a day |

One model on all 25 cases takes about 50 requests (two calls a job), so model A may need two days; B and C fit in one day each.

```
node scripts/run-eval.mjs A          # model A, main then held-out (also B or C)
node scripts/run-eval.mjs A retry    # only if some cases errored (429): reruns just those
node scripts/run-eval.mjs report     # re-grades saved answers with today's code check, then writes eval-report.md
npx promptfoo view                   # the results view
```

A run sends one case at a time, 4 seconds apart, so one model takes roughly 10 to 20 minutes. It writes `golden/runs/main-<model>.json` and `golden/runs/heldout-<model>.json`, and a retry writes `...-retry-N.json` beside them. `report` merges them into `golden/promptfoo-results.json` and `golden/promptfoo-heldout.json`, then writes `eval-report.md`.

`report` first runs `scripts/regrade.mjs`, which applies the current code check to every saved run with no model call (the judge's grades stay as they were). Older runs are kept in `golden/runs/prompt-v*/` and `golden/runs/before-25-cases-2026-12-18/` (the last B and C runs on the old 20-case set).

The category is checked in code (`assertions/category-check.mjs`); only the reason goes to the judge (`judge-provider.mjs`, Claude Haiku via `claude -p` on the Pro plan, free at the margin). Each case is one judge call, so a full run of one model also uses 25 calls of your Claude Pro allowance.

The model is set by `MODEL` in `.env`; the reasons for the model and the caps are in `venture/docs/decision-log.md`.
