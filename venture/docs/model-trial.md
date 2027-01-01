# Model trial: plan (step 29)

**Not run. No model has been chosen for real pages.** I decided to stay on free limits, so a paid model waits.

## The question

Which model reads a handwritten udhaar page well enough, under terms I can accept for customers' data?

## Conditions before a model is tried

1. Its provider's terms say our data isn't used for training, and say how long it is kept.
2. Its price for each page fits under the cost limit in `metrics.md`.
3. A lawyer has read the data terms.

## The trial

- Pages: the same made-up pages for each model, at least 30, including faint, crossed-out and Urdu ones.
- Measured: right customer and amount, wrong but "sure" (the dangerous one), questions asked, time, cost.
- A model that is wrong and sure on more than 1 line in 100 is out, however cheap it is.
- **My pass marks, set on 2027-01-01 before any scored page was read:** at least 27 of 30 pages safe, at most 24 of 240 lines asked about (12 of them are smudged, so asking there is right), and at most 2 lines wrong and sure (the 1 in 100 above). All three must hold.

## Two free models on made-up pages (2027-01-01)

This is the trial step 29 asks for. It can't choose a model for real pages: free endpoints don't meet condition 1.

- **Now:** `google/gemma-4-31b-it:free`. **On trial, my choice:** `nvidia/nemotron-3.5-super-vl:free`. Both have open weights.
- **Pages:** `evals/pages/pages.ts` draws the same 30 for each, 8 lines a page, 6 pages of each kind: clean, faint, crossed out, smudged, Urdu. They use handwriting-like fonts and the Urdu is printed, so they are easier than real pages. Failing here counts; passing here isn't enough.
- **Scored by code** after the product's own checks. A page is safe when no line is wrong and sure, missed or invented. Asking about a smudge is right.
- **Cost:** both are free, so a job costs $0. Time and tokens are compared instead.
- **Run:** `evals/pages/trial.ts gemma` and `evals/pages/trial.ts nemotron`. Each stops after 50 seconds or three refusals and carries on the next time.
- **Tried once on a page that isn't scored:** neither answered (Gemma 429, Nemotron 503).

## Result

**Not finished.** On 2027-01-01 the present model read 1 page of 30 (smudged: 6 lines right, 2 asked, safe) and the trial model read none: its free endpoint was busy, then the day's free calls for all models ran out. One page says nothing about either model.
