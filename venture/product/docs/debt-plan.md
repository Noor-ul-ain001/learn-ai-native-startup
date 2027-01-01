# Debt plan (step 28)

Sorted by me on 2027-01-01: D10, D13, D15 and D16 before a shop comes into the app, D11 and D12 later. On 2027-01-01 I asked for early dates; my co-founder picked these.

| Group | Findings | When |
| --- | --- | --- |
| Fixed first | D1 to D8 | Done 2026-12-23 |
| Fixed next | D9, D14, D17, D10, D16 | Done 2027-01-01 |
| Before a shop comes into the app | D13, D15 | 2027-01-05 |
| Soon after | D12 | 2027-01-10 |
| Acceptable for now | D11: no shop uses the chat worker | Look again 2027-01-31 |

## Sprints

1. **Correctness (done):** D1 to D8, each with a test.
2. **Load:** photo reading moved to a queue (D9, done). Connections are shared through Neon's pooler (D10, done). Still open: the load test of step 35.
3. **Tidy:** remove the learning workers (D12), tool choice recorded again with the newer tools (D13, 2027-01-01): 42 of 48, still open because of `start_close`.

## CI

`.github/workflows/product.yml` checks types, all tests, the shop walls and the recorded tool choice. It needs no key.

Since 2027-01-01 a pull request can't merge into `main` until all five checks pass (GitHub, **Settings > Branches**). As the owner I can still push straight to `main`, and then the checks only report afterwards.

The tool-choice check replays recorded answers. It catches a renamed tool, a changed question or a worse recording. It can't show how a model answers today.

## Decisions added to `CLAUDE.md`, with my yes, 2027-01-01

- Days and months are Pakistan time, from `src/pakistan-time.ts` only.
- Work over many shops goes through `eachAlone`.
- No model key means an error, never an empty reading.
- Every company table is listed in `src/platform/schema.ts`.
- Models are called through `src/platform/models.ts` only.
