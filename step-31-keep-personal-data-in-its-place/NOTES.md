Done when: every flow in `venture/product/docs/personal-data-flows.md` has an action I chose, with a reason; `venture/product/docs/privacy-filter-eval.md` gives precision and recall per label on at least 100 made-up texts, with the operating point I chose for each flow; the canary suite passes and every flow fails closed when the filter is down; the placeholder mapping is walled, deleted and kept no longer than I chose; and my decisions, grades, practice score and reflection are here and the work is tagged `step-31-done`.

# Step 31 notes: Keep Personal Data in Its Place

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence above, waiting for my review. The filter, the module and the canary suite were written on 2026-12-23. The flows table and `privacy-check` were added on 2026-12-31.

## What is ready

- `venture/product/docs/personal-data-flows.md`: 15 flows, taken from the code. **The action column is empty: it is mine to fill.**
- `venture/product/privacy-filter/`: the open-weight filter as a small service. It runs on my own computer.
- `venture/product/src/privacy/`: mask, mask and restore, refuse. Its actions are the co-founder's defaults until I choose.
- `venture/product/docs/privacy-filter-eval.md`: measured on 120 made-up texts. **The filter hid 25 of 64 names.** The operating points are empty: they are mine to choose.
- `venture/toolkit/privacy-check/`: lists phones, emails, CNICs and account numbers in files I'm about to commit. It doesn't find names.

## Tests

- 2026-12-31: `test/privacy` and `test/cross-tenant`, **21 tests in 3 files passed**. They cover the canaries, the filter stopped, another shop's placeholders, expiry and deletion.
- 2026-12-31: `privacy-check`, 2 tests passed. Run on every changed file, it listed 4 lines, all in `venture/docs/a6-model-terms.md`, for me to look at.

## Found while listing the flows

- **The filter gave an error on some Urdu texts**, because one letter can be split over two of the model's tokens. Fixed and tested (`test/privacy/place.test.ts`). The product would have refused those texts, not leaked them.
- **Feedback text is stored as typed.** No filter is wired there (flow 10).
- `chat_turn`, `support`, `experience` and `public_report` exist in the module and its tests, but no product code uses them yet.
- A photo can't be masked by a text filter. Real pages stay blocked by the model policy (A6).

## Limits

- The filter is a measured layer. It misses some names. It is never anonymization, and never a guarantee.
- It isn't on staging: Cloudflare Containers need the paid Workers plan, so production needs that plan. Cost per 1,000 messages there is not measured.
- Golden-set accuracy with and without masking is not measured: no model turn goes through the filter yet.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

1. Fill the action column, and choose how long placeholders are kept.
2. Write three ways I expect the filter to fail on my field's text, before I read the evaluation.
3. Say which mistake costs more in each flow, then choose each operating point from the evaluation.
4. Put the two hardest choices in the decision log. Then my co-founder changes `FLOWS` to match.
5. Practice, grades, reflection, commit, tag `step-31-done`, push.
