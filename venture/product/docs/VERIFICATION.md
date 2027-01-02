# What is proven, at four levels (step 34)

**Draft, last whole run 2027-01-01, for commit `a4a54f3`; the rows dated 2027-01-02 are newer, on work not committed yet. It isn't a release.**

| Level | What ran | Result | Not covered |
| --- | --- | --- | --- |
| 1. Code | `npm run typecheck` | Passed, 228 files | A person's review of the changes since 2026-12-30 |
| | `npm audit`, 2027-01-01 | 0 findings. On the morning of 2026-12-31 there were 8 (6 high, 2 moderate): fixed by `ws` 8.23.4 and `glob` 15.0.20 in `overrides` | `glob` 15 is a bigger step than Promptfoo asks for. Its two set-ups validate; no paid eval was run on it |
| 2. Tests | All of `npm test`, on a local database with made-up shops | All 514 passed (483 in Node, 31 in the Workers runtime), 2027-01-01, **not in one clean run**: on a laptop short of memory three files ran out of time, with no wrong answer, and passed when run again. One of those tests makes the whole schema three times and needs about 35 seconds alone, so its limit is now 180 seconds | Anything deployed |
| | The same checks on GitHub, for `a4a54f3`, 2027-01-01: types, shop walls, recorded tool choice, Node tests, Worker tests | All five passed, in one clean run | Anything deployed |
| | Tool choice by a free model, all the connector's tools offered, 2027-01-02 | **Not finished:** 36 of the 38 answered are right, all 6 held-out ones among them. 10 questions wait for the next day's free calls | The Claude API's connector |
| | The same, as recorded on 2027-01-01 | 42 of 48, but **measured wrongly**: the test server didn't offer `start_close` or `get_job_status`, so no model could choose them. CI replays this recording until the new one is whole. A worse recording fails | The long-work tools |
| | 100 made-up shops closing at once, on my laptop (`load-report.md`) | All closed, none mixed | See the next row |
| | Made-up shops closing on staging, on Cloudflare's free plan (`load-report.md`) | **Not passed.** 9 of 11 closed, none mixed. The approval page was stopped by the 10 ms limit | The paid plan. The fix for the lost approval was checked on staging with one shop, apart from the 48-hour wait |
| 3. The running product | Staging from outside: the wall between two made-up shops, and the doors without a sign-in | 11 of 11 passed (`step-26-first-users/work/staging-check-2026-12-31.md`). **The browser run is not done** | A browser run on staging as a made-up shop |
| | The dev copy from outside, 2027-01-01, after the last deploy: the same wall check | 11 of 11 passed | The connector, WhatsApp and page photos; the schedules don't run there (D15) |
| 4. Right answers | Nothing | **Not done.** `verification/oracle.md` is empty | Everything |

**What this allows:** more work with made-up shops. **What it doesn't:** a release to a real shop.

Decision (my co-founder, at my request, 2027-01-01; I can change it): **no release to a real shop.** Targets before one:

- Tool choice: at least 45 of 48, and no wrong tool for a request that should be refused. 2027-01-02: 36 of 38, 10 still to ask.
- Screens: at least 19 of 20. 2027-01-02: 19 of 20, but 19 of the answers were recorded without the long-work tools, so it is measured again before it counts.
- No paid model key for now.
