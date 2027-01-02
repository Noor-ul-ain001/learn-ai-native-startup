Done when: every flow in `venture/product/docs/personal-data-flows.md` has an action I chose, with a reason; `venture/product/docs/privacy-filter-eval.md` gives precision and recall per label on at least 100 made-up texts, with the operating point I chose for each flow; the canary suite passes and every flow fails closed when the filter is down; the placeholder mapping is walled, deleted and kept no longer than I chose; and my decisions, grades, practice score and reflection are here and the work is tagged `step-31-done`.

# Step 31 notes: Keep Personal Data in Its Place

**Status: I tagged this step on 2027-01-01, with parts of it still open,** named below. Drafted by my co-founder on 2026-12-31, including the "Done when" sentence above. I decided to tag it; I haven't said that I reviewed every line. My privacy decisions were made on 2027-01-01. The filter, the module and the canary suite were written on 2026-12-23. The flows table and `privacy-check` were added on 2026-12-31.

## What is ready

- `venture/product/docs/personal-data-flows.md`: 15 flows, taken from the code. I chose all 15 actions on 2027-01-01.
- `venture/product/privacy-filter/`: the open-weight filter as a small service. It runs on my own computer.
- `venture/product/src/privacy/`: mask, mask and restore, refuse. Its actions are my choices of 2027-01-01.
- `venture/product/docs/privacy-filter-eval.md`: measured on 120 made-up texts. **The filter hid 25 of 64 names.** I chose no score: no flow asks the filter today.
- Added 2027-01-02 by my co-founder: two extra layers for names (the shop's list, and the words around a name). With the filter they hid **54 of 65 names on 100 held-out made-up texts**; the filter alone hid 20. 11 names still got through, and no flow uses them.
- `venture/toolkit/privacy-check/`: lists phones, emails, CNICs and account numbers in files I'm about to commit. It doesn't find names.

## Where I expected the filter to fail (2027-01-01)

My words: "Urdu likhai, chhote naam, aur "bhai" wale naam".

1. Names in Urdu script.
2. Short names.
3. Names with "bhai" after them.

The evaluation was already in the repo when I answered. I was asked to say if I had read it, and I didn't say either way.

## Tests

- 2026-12-31: `test/privacy` and `test/cross-tenant`, **21 tests in 3 files passed**. They cover the canaries, the filter stopped, another shop's placeholders, expiry and deletion.
- 2026-12-31: `privacy-check`, 2 tests passed. Run on every changed file, it listed 4 lines, all in `venture/docs/a6-model-terms.md`, for me to look at.
- 2027-01-01, after my choices were built: the whole suite, 501 tests. 499 passed; 2 ran out of time while two halves ran at once, and passed when their files ran alone.
- 2027-01-01: `privacy-check` on the 66 changed files listed 7 places. My co-founder looked at each: a package name, made-up test numbers and arithmetic, and no real person's details. It doesn't find names, so I still read the diff.

## Found while listing the flows

- **The filter gave an error on some Urdu texts**, because one letter can be split over two of the model's tokens. Fixed and tested (`test/privacy/place.test.ts`). The product would have refused those texts, not leaked them.
- **Feedback text can hold a name** (flow 10). A text with an email or a long number is refused, and the form asks people to leave names out.
- `chat_turn` is ready and no product code uses it yet. `support`, `experience` and `public_report` are closed.
- **The rules took amounts for account numbers.** "500 450 1200" and "2026-12-01 500" were hidden whole. Found and fixed on 2027-01-01, when I chose that amounts must not go wrong; the test failed first. The price: an account number written with spaces is no longer hidden, unless it is an IBAN or a valid card number.
- **Words written with a WhatsApp photo waited in the queue** beside the sender's number, and nothing needed them. They stay out now.
- A new or changed log line fails `test/privacy/logs.test.ts` until I allow it.
- A photo can't be masked by a text filter. Real pages stay blocked by the model policy (A6).

## Limits

- The filter is a measured layer. It misses some names. It is never anonymization, and never a guarantee.
- It isn't on staging: Cloudflare Containers need the paid Workers plan, so production needs that plan. Cost per 1,000 messages there is not measured.
- Golden-set accuracy with and without masking is not measured: no model turn goes through the filter yet.

## The reviewer's questions (2027-01-01)

My co-founder played a privacy reviewer at an accounting practice.

- **Why do customers' names go to Claude and ChatGPT?** "naam ke baghair dukaandar ko pata nahi chalega kis ka udhaar hai". The reviewer accepted that, and found that neither the Allow screen nor the privacy notice told the owner. I chose to say it in both.
- **Is the data anonymous?** "nahi, filter ne 64 mein se sirf 25 naam chhupaye". The product also keeps names on purpose, and its rules hide only phones, emails and account numbers.

## Gilsdorf grades

Proposed by my co-founder, accepted by me on 2027-01-01.

| | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8/10 | Every flow has my action, and tests cover those the code enforces. 501 tests passed before the Allow screen changed, its own tests after it. Nothing of this step is on the dev copy yet |
| Completeness | 6.5/10 | The filter is measured but no flow asks it. Accuracy with and without masking, and cost on Cloudflare, are not measured. Support, learning from text and public reports are closed |
| Clarity | 8/10 | One table gives each flow's action and reason. Flows 7 and 8 have no reason of mine |

## What I would do differently

Proposed by my co-founder; I agreed on 2027-01-01: list every flow of personal data first, and only then decide whether a filter is needed. The filter was built on 2026-12-23, and no flow uses it today.

## Practice

Practice: 10 of 10 (no misses)

Reported by me on 2027-01-01. I first said 11 of 11, and corrected it when my co-founder pointed out that there are ten questions. The score is my own report; my co-founder has not seen the letters.

## Reflection

Drafted by my co-founder at my request, from what happened in this step; I read it and agreed with it on 2027-01-01.

- **What I learned:** a filter that hides 25 of 64 names is a help, never a promise. Where a missed name costs too much, the safe choice is to keep that flow closed.
- **What was hard:** the owner needs customers' names to know who owes what, but those names then reach Claude or ChatGPT. I let them pass and had the Allow screen and the privacy notice say so.
- **What I will learn next:** how to test the filter on Urdu names, short names and names with "bhai", where I expected it to fail.

## What only I can do

1. Done on 2027-01-01: the action column, and 24 hours for placeholders.
2. Done on 2027-01-01: three ways I expected the filter to fail.
3. Done on 2027-01-01: a missed name costs more, so the three flows that needed the filter are closed.
4. Done on 2027-01-01: my choices are in the decision log and in `FLOWS`.
5. Commit, tag `step-31-done`, push.
