# Debt plan (step 28)

My co-founder's proposal, waiting for my review. Dates are proposals.

| Group | Findings | When |
| --- | --- | --- |
| Fixed first | D1 to D8 | Done 2026-12-23 |
| Before the first pilot | D9, D10, D14, D15, D16 | 2027-01-15 |
| Beside new work | D12, D13 | 2027-01-31 |
| Acceptable for now | D11: no shop uses the chat worker | Look again 2027-02-28 |

## Sprints

1. **Correctness (done):** D1 to D8, each with a test.
2. **Load:** move photo reading to the queue (D9), one connection per request (D10), then the load test of step 35.
3. **Tidy:** remove the learning workers (D12), record tool choice again with the newer tools (D13).

## CI

`.github/workflows/product.yml` checks types, all tests, the shop walls and the recorded tool choice. It needs no key.

It doesn't stop a merge by itself. On GitHub: **Settings > Branches > Add rule** for `main`, tick **Require status checks to pass**, and choose the checks of the `product` workflow. They are listed after the first run.

The tool-choice check replays recorded answers. It catches a renamed tool, a changed question or a worse recording. It can't show how a model answers today.

## Decisions to add to `CLAUDE.md` when I agree

- Days and months are Pakistan time, from `src/pakistan-time.ts` only.
- Work over many shops goes through `eachAlone`.
- No model key means an error, never an empty reading.
- Every company table is listed in `src/platform/schema.ts`.
- Models are called through `src/platform/models.ts` only.
