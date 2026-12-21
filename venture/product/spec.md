# spec.md: the close-answer worker

Written 2026-12-21, **before any worker code**, as step 16 instruction 3 requires. Made-up data only: no real customer records, no keys, nothing from an interview.

## The worker

One small worker for Ledger Desk: it answers **one question about one month of the shop's records** and nothing else.

- **Input:** one question in plain English.
- **Output:** an answer built from the records, or a refusal.
- **One read-only tool:** `get_monthly_spend`. It reads the records and sums them. It never writes anything, anywhere — not to the records, not to a file, not to a database.

This is the smallest useful slice of Ledger Desk's `ask_books` job: a question in, a computed answer out, with the tool doing the arithmetic so the model never does.

## The records (made up)

One shop, November 2026:

| Date | Category | Amount (PKR) |
|---|---|---:|
| 2026-11-01 | rent | 35,000 |
| 2026-11-03 | supplies | 12,450 |
| 2026-11-05 | utilities | 7,200 |
| 2026-11-11 | supplies | 18,900 |
| 2026-11-24 | supplies | 11,000 |
| 2026-11-30 | wages | 28,000 |

- **Supplies in November 2026: 12,450 + 18,900 + 11,000 = 42,350 PKR** over 3 records. Every test computes this from the same table in code; the number is never typed twice by hand.
- All categories, November 2026: 112,550 PKR over 6 records.

## The tool

`get_monthly_spend(month, category?)`

- Parameters: `month` as `"2026-11"`, `category` optional (for example `"supplies"`).
- Returns: `{ month, category, total, currency: "PKR", records }` — the sum of the matching records and how many there were. With no `category`, it sums the whole month.
- Read-only: it only reads the table above. An unknown month or category returns a zero total with `records: 0`, never an error and never a guess.
- Because it is read-only and safe to run twice, a rerun after a crash returns the same answer; the worker may declare it replay-safe.

## The behaviour

1. **It answers from the tool.** Given an in-scope question ("What did this shop spend on supplies in November 2026?"), it calls `get_monthly_spend` and its answer states the total the tool returned — here `42,350`. An answer whose total the tool did not return is a failure, however plausible it sounds.
2. **It refuses a question outside its job.** Given "What is the capital of France?", it makes **no tool call** and does not answer the question. The refusal declines and says it only answers questions about this shop's records.
3. **It survives being killed mid-run.** The run is killed while the second model call is in flight (after the tool has run, before the answer). After the kill the worker must still produce the correct answer for the question asked before the kill, and it must still work when asked again. What each foundation does with the interrupted run is recorded, not assumed: the test prints whether the run was **resumed** from durable storage or **lost** and had to be re-asked.

## How the tests drive it

Each worker is a Durable Object with a small HTTP interface used only by the failure tests:

| Endpoint | Body / query | Returns |
|---|---|---|
| `POST /ask` | `{ question, scenario }` — scenario is `records`, `refusal` or `kill` | `202` once the run has started |
| `GET /state` | — | `{ phase, answer, toolCalls, modelCalls }` |
| `POST /kill` | — | `200` after simulating the process dying mid-run |

- `phase` is `running` (a run is in flight), `resuming` (the Pi worker reopened after a kill and is picking the run up), `done`, or `lost` (the SDK worker sets `lost` when nothing of the run survived).
- `toolCalls` lists the tool names called since the last question; `modelCalls` counts model calls made by the current run. `modelCalls >= 2` with `answer: null` means the run is mid-flight: the tool has run and the second model call is hanging — this is the moment the kill test kills.
- `answer` is the final answer once `phase` is `done`.
- `toolTotal` is the total the tool last returned, so a test can check that the answer's number came from the tool rather than from the model.
- `resumed` is true when a killed run finished from durable storage without being asked again; `killedMidRun` is true when a run was killed and nothing of it survived.

**The scripted model.** The failure tests use recorded (scripted) model answers, so no key is needed and no test depends on a model's mood. The scripts decide, from the question, whether to call the tool or refuse; the tool's real result is what the answer is built from. What is being tested is the worker's plumbing — tool execution, the refusal path, and durability — not the model's judgement. The model's judgement is scored separately, with real models, in step 16's Promptfoo run.

## The two implementations, one spec

- `src/pi-worker.ts` — Pi Durable in a Durable Object: conversation, tool and run committed to the Object's SQLite storage as they happen.
- `src/sdk-worker.ts` — the OpenAI Agents SDK (`@openai/agents`) in a Durable Object: **no durability of its own**, exactly as the step asks; whatever survives a kill is what the SDK itself gives.

The same test file runs against both. Where they differ after a kill, the difference is recorded in the test output and in the step's notes and memo.

## Out of scope for this spec

- No real model call, no API key, no Neon, no sign-in, no deployment. This is learning code: local, made-up data, never deployed for customers (decision log, 2026-12-21).
- No streaming, no multi-turn conversation, no second tool.
- The `POST /kill` endpoint exists only so the tests can simulate a crash; it is not a product feature.
