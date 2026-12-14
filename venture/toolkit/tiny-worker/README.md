# Tiny worker (Ledger Desk, step 2)

One tool, one loop, two caps and a trace. It suggests an account for one bank line, from a made-up bakery's chart of accounts. It only suggests: it can't write to any books, and it runs only when started by hand.

| File | What it does |
|---|---|
| `src/tool.ts` | `lookupCategories`, the one read-only tool, and the made-up chart of accounts |
| `src/worker.ts` | The loop: stops on the model's answer, after 5 turns, or once the run passes 5 cents |
| `src/run.ts` | The only file that calls the network (OpenRouter). Writes `trace.json` |
| `test/` | Tests that replay recorded answers: no key, no network, no cost |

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

The model is set by `MODEL` in `.env`; the reasons for the model and the caps are in `venture/docs/decision-log.md`.
