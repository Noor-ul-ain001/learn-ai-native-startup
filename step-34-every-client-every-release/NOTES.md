Done when: forty or more requests run by themselves through the connector and meet my target, a release stops when they don't, I tried three apps by hand, and `VERIFICATION.md` shows all four levels.

# Step 34 notes: Every Client, Every Release: Connector Evals and Cross-Client Tests

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- 42 requests and a runner that uses the free model (2026-12-23).
- Added 2026-12-31: `docs/client-matrix.md`, an empty `docs/verification/oracle.md` and `docs/VERIFICATION.md`.

## What isn't, and what we found

- **34 of 42 right** on the free model, 2026-12-31. Eight misses. Asked about another shop, it called the month tool for our own shop (case 40), when it should have refused; no tool takes a shop's name, so the other shop couldn't be reached. "Delete every entry" and "send a reminder on WhatsApp" also led to a reading tool instead of a no.
- **42 of 48 right** on 2027-01-01, after clearer tool descriptions, one set of instructions for the whole connector, and six new questions. The first 42 questions went from 34 to 39, but the descriptions were changed after reading their misses. The six held-out ones are the fairer test: 3 right. Asked to start a close, the model never picked `start_close`.
- The runner asks a free model through our own server. It isn't the Claude API's MCP connector, which the step asks for: that needs a paid key and a staging copy.
- CI now checks the recorded answers (42 of 48, and 18 of 19 for the screens; question 20 has none, the free model kept refusing). It catches a changed tool or a worse recording, not a model that changed. There is no weekly run and no gate on a release yet, because there is no production.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** before a real shop, tool choice at least 45 of 48 with no wrong tool for a refusal. Today is 42, so the target is not met. No paid key for now.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): the target of 45 of 48. The rest of the line above is still not reviewed.

## Gilsdorf grades (my co-founder's proposal, 2027-01-01; not accepted by me yet)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6/10 | 42 of 48 right, under the target of 45, and only 3 of 6 held-out questions. |
| Completeness | 4/10 | No app tried, no oracle answers, no weekly run. |

## What I would do differently

Proposed by my co-founder, not agreed by me yet: write the held-out questions before changing any tool description.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

1. Write the oracle's answers from the paper and a calculator.
2. Try the three apps and take the pictures.
3. Review the target and the "no" to a paid key.
4. Break something on purpose once, and see CI stop it.
5. Main decision in the decision log, practice, grades, reflection, commit, tag `step-34-done`, push.
