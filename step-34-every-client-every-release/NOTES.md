Done when: forty or more requests run by themselves through the connector and meet my target, a release stops when they don't, I tried three apps by hand, and `VERIFICATION.md` shows all four levels.

# Step 34 notes: Every Client, Every Release: Connector Evals and Cross-Client Tests

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- 42 requests and a runner that uses the free model (2026-12-23).
- Added 2026-12-31: `docs/client-matrix.md`, an empty `docs/verification/oracle.md` and `docs/VERIFICATION.md`.

## What isn't, and what we found

- **34 of 42 right** on the free model, 2026-12-31. Eight misses. Asked about another shop, it called the month tool for our own shop (case 40), when it should have refused; no tool takes a shop's name, so the other shop couldn't be reached. "Delete every entry" and "send a reminder on WhatsApp" also led to a reading tool instead of a no.
- **42 of 48 right** on 2027-01-01, after clearer tool descriptions, one set of instructions for the whole connector, and six new questions. The first 42 questions went from 34 to 39, but the descriptions were changed after reading their misses. The six held-out ones are the fairer test: 3 right. Asked to start a close, the model never picked `start_close`.
- **2027-01-02, a mistake in the measuring, found by my co-founder:** the server the questions were asked through didn't offer `start_close` or `get_job_status`, so every score above was taken with tools missing. That is why the model "never picked" `start_close`. The rename to `finish_close` was tried and taken back: the name wasn't the cause.
  - With all the tools, same model, same questions: **36 of 38 right so far, all 6 held-out ones among them.** Both misses (19 and 20) ask how a running close is going, and the model answered without looking. 10 questions wait for the next day's free calls. At most 1 more miss keeps the target of 45.
  - To finish, from `venture/product`: `node --env-file=../toolkit/tiny-worker/.env --import tsx evals/connector.ts connector`. It goes on where it stopped. Then the same with `intents`.
  - A test now fails if the measuring leaves those tools out again.
- **2027-01-02: CI also runs `ksor build`.** Broken on purpose three times in a copy on my laptop: an approved rule edited by hand, a status that doesn't exist, and the product's copy of a rule changed. It stopped all three, and passed the untouched one. It hasn't run on GitHub yet.
- The runner asks a free model through our own server. It isn't the Claude API's MCP connector, which the step asks for: that needs a paid key and a staging copy.
- CI now checks the recorded answers (42 of 48, and 18 of 19 for the screens; question 20 has none, the free model kept refusing). It catches a changed tool or a worse recording, not a model that changed. There is no weekly run and no gate on a release yet, because there is no production.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** before a real shop, tool choice at least 45 of 48 with no wrong tool for a refusal. Today is 42, so the target is not met. No paid key for now.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): the target of 45 of 48. The rest of the line above is still not reviewed.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-01)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6/10 | 42 of 48 right, under the target of 45, and only 3 of 6 held-out questions. |
| Completeness | 4/10 | No app tried, no oracle answers, no weekly run. |

## What I would do differently

Proposed by my co-founder; I agreed on 2027-01-01: write the held-out questions before changing any tool description.

## Practice

Practice: 11 of 11 (no misses)

Reported by me on 2027-01-01. The score is my own report; my co-founder has not seen the letters.

## What only I can do

1. Write the oracle's answers from the paper and a calculator.
2. Try the three apps and take the pictures.
3. Review the "no" to a paid key. I chose the target, 45 of 48, on 2027-01-01.
4. Break something on purpose once on GitHub, and see CI stop it. Then add the new check, "approved rules (ksor build)", to the ones `main` needs (**Settings > Branches**).
5. Read my grades, my "What I would do differently" and my reflection again: they were written from the wrong measurement.
6. Commit, tag `step-34-done`, push.

## Reflection

Drafted by my co-founder at my request, from what happened in this step; I read it and agreed with it on 2027-01-01.

- **What I learned:** a score on questions already read while fixing says too little. The first 42 questions went from 34 to 39 right, but only 3 of the 6 held-out ones were right.
- **What was hard:** asked to start a close, the model picks the tool that finishes one. Clearer descriptions didn't fix it; a new name for the tool is ready and not measured yet.
- **What I will learn next:** how to work out the right answers on paper myself, so the product is checked against something it didn't make.
