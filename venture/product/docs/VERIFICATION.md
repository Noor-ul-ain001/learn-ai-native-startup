# What is proven, at four levels (step 34)

**Draft, 2026-12-31. For work that isn't committed yet, so it names no commit. It isn't a release.**

| Level | What ran | Result | Not covered |
| --- | --- | --- | --- |
| 1. Code | `npm run typecheck` | Passed, 213 files | A person's review of the changes since 2026-12-30 |
| | `npm audit`, 2026-12-31 | 0 findings. That morning there were 8 (6 high, 2 moderate): fixed by `ws` 8.23.4 and `glob` 15.0.20 in `overrides` | `glob` 15 is a bigger step than Promptfoo asks for. Its two set-ups validate; no paid eval was run on it |
| 2. Tests | All of `npm test`, on a local database with made-up shops | All 472 passed | Anything deployed |
| | Tool choice by a free model | 34 of 42. The recorded answers now run in CI, so a worse recording fails | The Claude API's connector |
| | 100 made-up shops closing at once, on my laptop (`load-report.md`) | All closed, none mixed | See the next row |
| | Made-up shops closing on staging, on Cloudflare's free plan (`load-report.md`) | **Not passed.** 9 of 11 closed, none mixed. The approval page was stopped by the 10 ms limit | The paid plan. The fix for the lost approval was checked on staging with one shop, apart from the 48-hour wait |
| 3. The running product | Staging from outside: the wall between two made-up shops, and the doors without a sign-in | 11 of 11 passed (`step-26-first-users/work/staging-check-2026-12-31.md`). **The browser run is not done** | A browser run on staging as a made-up shop |
| 4. Right answers | Nothing | **Not done.** `verification/oracle.md` is empty | Everything |

**What this allows:** more work with made-up shops. **What it doesn't:** a release to a real shop.

My decision: ____
