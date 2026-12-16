# Step 2 notes: How AI Workers Work

**Done when:** my tiny worker in `venture/toolkit/tiny-worker/` suggests a category for a bank line using one tool, stops at five turns or five cents, writes a `trace.json` from one real run, and passes its tests with no key, all committed and tagged `step-02-done`.

## What I did

- Built a tiny worker for Ledger Desk in `venture/toolkit/tiny-worker/`, using a free model through OpenRouter instead of a paid Anthropic key (see the decision log, 2026-12-13).
  - `src/tool.ts`: one read-only tool, `lookupCategories`, over a made-up chart of accounts for a made-up bakery.
  - `src/worker.ts`: the loop, with a five-turn cap (checked before each call) and a five-cent cap (checked after each call).
  - `src/run.ts`: the real model call and `trace.json`.
- **The first real run failed.** `meta/muse-ember-1.1:free` is not available in my region: Google refused with 403, then Meta with 502. No call was answered and nothing was billed. Following my decision log, I switched to the backup and then made it the main model: `nvidia/nemotron-3-ultra-550b-a55b:free`.
- The raw error from the failed run included my OpenRouter account ID and went into `trace.json`. We changed `run.ts` to keep only the status and message, and the next run overwrote the file.
- **The real run on Nemotron Ultra**, from the committed [`trace.json`](../venture/toolkit/tiny-worker/trace.json):

  | Call | Input tokens | Output tokens | Time | Finish reason | Tool |
  |---|---|---|---|---|---|
  | 1 | 407 | 144 | 4.1 s | `tool_calls` | `lookupCategories` |
  | 2 | 618 | 131 | 3.3 s | `stop` | none |

  It stopped as `answered` after 2 calls, at a total cost of 0 credits. Its answer was **5000 – Flour and Ingredients**, a real account from the chart. This was my second run on Nemotron, recorded so the tests could replay it. The first run gave the same answer but its trace was overwritten. Of call 1's 144 output tokens, 117 were the model's reasoning ([`real-run.json`](../venture/toolkit/tiny-worker/test/fixtures/real-run.json)).
- **Tests with no key** ([`test/worker.test.ts`](../venture/toolkit/tiny-worker/test/worker.test.ts) and [`test/tool.test.ts`](../venture/toolkit/tiny-worker/test/tool.test.ts)). Two run from the real recorded fixture; the rest use synthetic answers, labelled as made up:
  - the tool is called once with `{"type":"expense"}`;
  - the run stops on the answer;
  - the turn cap stops at exactly 5 calls;
  - the cost cap stops further calls;
  - an answer is kept even when it passes the cost cap;
  - the tool returns only the type asked for, and answers a typo (`"expenses"`) or arguments that aren't JSON with an error message, not a crash.
- **Failing first:** I broke the turn cap on purpose (`turn > MAX_TURNS + 1`). The turn-cap test failed ("expected length 5 but got 6"), and the worker still claimed "Stopped after 5 turns". Counting the calls caught the broken cap, where trusting the message would have missed it. With the cap restored, all 5 loop tests passed in about 0.5 s with the key removed from the environment. The 3 tool tests were added in the end-of-step review, and all 8 tests pass.
- How to run and test it is in the worker's [`README.md`](../venture/toolkit/tiny-worker/README.md).
- **Spending limit:** I don't have an Anthropic Console key or workspace. I use an OpenRouter free model with no card, so there is nothing to spend. The OpenRouter key is only in the git-ignored `.env` (checked with `git check-ignore`). Before I switch to any paid model, I set a spending limit first.

## Decisions (all in [`venture/docs/decision-log.md`](../venture/docs/decision-log.md))

- Caps: five turns and five cents. (Me)
- Model: Muse Ember first, then Nemotron Ultra as main after the region error. (Me)
- Keep an answer when the answering call passes the cost cap. (Me)
- The customer promise: what the worker will and won't do today. (Co-founder's wording, which I accepted)

## Checking my understanding

- **Walkthrough questions, 3/3:** the turn cap allows exactly 5 calls; the cost cap can overshoot by one call; a bad tool input comes back to the model as an error, not a crash.
- **Talk-it-through, 5 questions:**
  - Right on: the worker only suggests; trust the trace, not the model's words; in MCP the host runs the loop, so the controls belong in the tools.
  - Shaky on questions 4 and 5: I promised more than I have built ("it works on its own", "it does everything a person does").
  - The lesson: Promise customers only what is built today, so they keep verifying their books instead of trusting the worker with everything.

## The six words, in my own words

- **Model:** The AI that understands input and generates responses but cannot perform actions on its own.
- **Token:** A small unit of text processed by the model; more context can mean more tokens.
- **Tool:** A function that my code executes when the model requests it.
- **Agent loop:** A repeated process where the model thinks and asks for a tool, my code runs it and sends back the result, and the loop stops when a limit is reached or the task is complete.
- **MCP server:** Connects AI applications to tools and data, while the host manages the agent loop.
- **AI Worker:** An AI system that uses models and tools to complete tasks on its own, without someone asking each time, within defined limits, not just chat with users.

## Practice questions

- Score: 10 / 11
- Domains of my misses: Domain 4, Building Universal AI Applications (4.2): question 1. I chose a prompt line instead of caps the code enforces. Re-read Key concepts.

Practice: 10 of 11

Missed: 1, Domain 4, Building Universal AI Applications (4.2)

## Gilsdorf grades

From the end-of-step review on 2026-12-14, graded by Claude Code (my AI co-founder). Final Gilsdorf grades (out of 10): Correctness 9.5/10, Safety/tenant isolation/privacy 9.5/10, Clarity 9.5/10.

| Area | Round 0 | Final (round 2) | Evidence |
|---|---|---|---|
| Correctness | 8.0 | 9.5 | 8 of 8 tests pass and the type check is clean. Round 0 problems: my run table didn't match the committed `trace.json`, no claim linked to its evidence, and input checking was untested. Fixed by matching the table to the trace, linking each claim and adding 3 tool tests |
| Safety, tenant isolation, privacy | 9.5 | 9.5 | No key, account ID or personal detail in any committed file (scanned); `.env` git-ignored; error bodies stripped of account IDs; fixture keeps only the fields the loop needs; all data made up. Tenant isolation: not applicable yet, because the worker has no companies or stored data |
| Clarity | 8.0 | 9.5 | Every part of the code has a comment saying why it's there. Added a worker README with how to run, test and re-record (Git Bash and PowerShell); fixed the table that contradicted the trace |

Not graded: the spending-limit checklist item (I use a free OpenRouter model, not a Console key) is for my grader to accept or not.

## What I would do differently

Next time I would check that a model is available in my region before choosing it, because Muse Ember failed with a region error.

## Reflection

- **What I learned:** I learned how AI Workers use tools, follow an agent loop, and work within defined limits.
- **What was hard, and how I got past it:** Choosing a working free model and understanding why we broke the turn cap on purpose to see the test fail was challenging. I got past these by switching models and running the tests.
- **What I will learn next on my own:** I will explore MCP servers, tool calling, and how to build more capable and reliable AI Workers.
