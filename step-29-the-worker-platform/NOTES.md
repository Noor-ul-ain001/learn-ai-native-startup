Done when: every worker has a contract that code enforces; models are chosen by data class, with fallbacks inside the policy; each call is charged to one worker and one shop; other software can use the product by key and webhook; the model trial is run and I chose from it; and my decisions, grades, practice score and reflection are here and the work is tagged `step-29-done`.

# Step 29 notes: The Worker Platform

**Written by my co-founder on 2026-12-23. I tagged it on 2027-01-02.** I accepted its grades and decided to tag it; I haven't said that I reviewed every line. Updated on 2027-01-02.

**Status: I decided on 2027-01-02 to tag this step with parts of it open.** Not done yet:

- **The model trial:** 1 of 60 page reads is done, so there is no result and I haven't chosen a model. The free limit is 50 calls a day.
- **AI Gateway:** built for the dev copy and switched off, because its token isn't set.
- **The routing report** has only seen made-up rows.
- **The standalone worker** keeps its rows in memory.

When these are closed, the new tag will be `step-29-done-v2`.

## What was built

- Three workers with contracts, and a switch for each shop's owner.
- A model policy. **With real data, no model may read a page today.** I have to choose one.
- API keys, a public API (`docs/openapi.json`, made from the tools themselves) and one signed webhook.
- Limits: 60 calls a minute for each key, 30 pages a day for each shop.
- A routing report in `scripts/weekly-report.ts`. Its only run used made-up rows.

## Tests

`test/platform/control-plane.test.ts`: tools outside a contract, suspended and retired workers, models and fallbacks, keys, limits, webhooks, and the other shop shut out of each. These were written after the code, so I never saw them fail first.

Passed on 2026-12-23 (as part of 160 tests in 21 files, then again in a 37-test run of the platform and deletion suites). `npm run typecheck`: no type errors in 194 files. `scripts/migrate-platform.ts` ran on the Neon dev branch that day: `workers`, `limits`, `api_keys`, `webhooks`, `usage` and the other platform tables are ready, with forced row-level security.

## Added on 2027-01-01: the model trial is ready, not run

- I chose the free `nvidia/nemotron-3.5-super-vl:free` to try against the present reader. The plan is in `venture/docs/model-trial.md`.
- Built by my co-founder: 30 made-up pages, scoring by code (`test/platform/page-trial.test.ts`, 4 tests) and a runner that carries on after the free limit.
- My pass marks: 27 of 30 pages safe, at most 24 questions, at most 2 lines wrong and sure. Set before any scored page was read. Neither model answered on the first try: both free endpoints were busy.

## Added on 2027-01-01: AI Gateway, dev only

- **My decision:** on for the dev copy, off everywhere else.
- My co-founder made the gateway `ledger-desk-dev` and the code. It refuses real pages, refuses to run without its token, and keeps no page in its log. The test failed first.
- **Dev deployed on 2027-01-01 with my approval**, with the gateway switched off: its token was not on the Worker. Once I set it, one more deploy turns it on.
- 495 tests passed before the deploy, and 11 of 11 wall checks on the live copy after it. The two schedules were refused (the free plan's limit, D15).

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-01)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6/10 | Contracts, limits, keys and webhooks are tested, but the tests came after the code. The model trial isn't finished, and the routing report has only seen made-up rows, so no routing change was made or refused. |
| Safety | 8/10 | No model may read a real page, and a test holds that. A key never approves and never leaves its shop. |
| Clarity | 7/10 | The policy names the file behind each rule. AI Gateway is built for dev and still switched off. |

## What I would do differently

Limit ka hisaab pehle: main pehle calls ginungi, phir trial shuru karungi. (My own choice, 2027-01-02, from four points my co-founder listed. The count: 30 pages for 2 models is 60 calls, and the free limit is about 50 a day.)

## Practice

Practice: 11 of 11 (no misses)

Done by me on the academy's practice page on 2027-01-01, with the questions renewed on 2026-12-27. The score is my own report; my co-founder has not seen the letters. Before it, one question from the older version as a warm-up: right.

## Reflection

My own answers, given in chat on 2027-01-02; my co-founder asked the questions and tidied the wording.

- **What I learned:** pass marks pehle rakhna, kyunke agar 27 ki line pehle se na likhi hoti to main 22 par bhi kehti: "22 bhi theek hai, chal jayega."
- **What was hard, and how I got past it:** model ka trial ruk gaya, kyunke free limit khatam ho gayi thi. Yeh abhi hal nahi hua: maine limit khulne ka intezar kiya.
- **What I will learn next on my own:** paid model ka kharcha: ek page parhne ki qeemat khud nikalungi.

## What only I can do

- Choose a model for real pages (`venture/docs/model-trial.md`), and set the token for AI Gateway.
- The standalone worker keeps its rows in memory, like its books.
- Commit, tag `step-29-done`, push.
