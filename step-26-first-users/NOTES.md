Done when: two shops with a named sponsor (by role) and a signed contract of success are using a production deploy; their existing balances came in through the door; feedback is recorded as structured items; at least three rounds of hear, change and measure are logged; and my grades, practice score and reflection are here and the work is tagged `step-26-done`.

# Step 26 notes: First Users

**This step is not done. There are no users, no pilots and no production deploy.** Staging is not production. On 2026-12-23 my co-founder prepared what can be prepared without them.

## What was prepared

- **A shop's existing udhaar can come in** through the door: checked whole, approved by the owner, once.
- **A real mistake was found on the way.** Every statement began from an opening balance of zero, so from the second month on, every total would have been wrong. Balances now carry over from the last closed month, and no statement is drafted while an earlier month is open.
- **A second one:** a new customer could be given an account code already used for another customer, which would have joined two people's udhaar.
- Staging and production settings, and a release checklist (`docs/deploy.md`).
- Structured feedback, and drafts of the contract of success and the onboarding steps.

## Added on 2026-12-31

- **A wall check for a deployed copy**, `venture/product/scripts/check-walls-live.ts`: it makes two shops of its own and tries to cross from each into the other. Run on staging the same day: 11 of 11 passed (`work/staging-check-2026-12-31.md`).
- **Staging is deployed**, with made-up shops only. My co-founder ran `scripts/first-deploy-staging.ts` after my yes; its secrets were made at random and never shown. It got its own database because two copies can't share sign-in keys, and it has no schedules because the account's five free ones are used.
- The pilot invitation in `work/pilot-launch-kit.md` is corrected for owners who have never met me. Not sent.
- **A one-page kit for the payment test**, `work/payment-test-kit.md`: what I say, how I close a month by hand at the shop, and an empty table of counts. On 2026-12-31 no owner had been asked yet. Two shops that meet my five conditions are chosen (N01, N02).
- **Main decision so far:** the price stays PKR 1,000 even if an owner offers less (decision log).
- **The load test on staging did not pass:** 9 of 11 made-up months closed on Cloudflare's free plan (`venture/product/docs/load-report.md`). It uncovered an owner's yes that the close never heard of. Fixed, deployed to staging and checked there.
- **A plan for a short pilot by hand**, `work/hand-pilot-plan.md`: what it covers of this step, what it can't, and a one-page agreement. **I chose it on 2026-12-31** because time is short (decision log).

## First answers from real owners (told to my co-founder on 2027-01-01)

| Shop | The price was said | Answer | Day fixed | Month closed | Signed | Cash |
| --- | --- | --- | --- | --- | --- | --- |
| N01 | Yes | Said yes, by mouth | No | No | No | 0 |
| N02 | Yes | Put me off | No | No | No | 0 |


Later the same day I reported talking to N02 again (still no, no day) and to N03, who is new: 3 January in the evening, but the price isn't agreed (I asked 1,000; 600-700 was offered). Details, and how far this can be relied on, are in `work/payment-test-kit.md`.

- **3 of 10 asked, 0 paid.** By my own rule a yes without a day isn't a yes yet.
- **Not asked or not written down:** how long the owner's own way takes, the owners' own words, and the day of each visit.
- **Still open:** both pilots, the signed agreements, the three rounds, real records through the door, and production.
- **My next visit:** a day from N01, and the time question to every owner.

## Tests

- 2026-12-31: typecheck and the whole suite pass: 472 tests, after the last code change of the day.
- `test/cross-tenant/walls-live.test.ts`: the wall check passes where the walls stand, and fails when the test breaks one on purpose.
- `test/platform/opening.test.ts`: seven kinds of broken list refused, nothing recorded before approval, once only, two months carried over.
- `test/platform/feedback.test.ts`, and two new contract tests that run on both the fake and the Postgres adapter.

## Gilsdorf grades (interim: the preparation only)

**Graded by my co-founder on 2026-12-31, not yet accepted by me. One round.** The step itself can't be graded: the checklist items about pilots, production and the three rounds are open, and an open item counts for more than any grade. To be graded again at the end.

| Area | Grade | Evidence | What lowers it |
| --- | --- | --- | --- |
| Correctness | 7/10 | 472 tests pass. Balances import: seven kinds of broken list refused. The lost-approval fix worked on staging | The load test did not pass on the free plan. Nothing has run with a real shop or on production |
| Safety, tenant isolation and privacy | 8/10 | Wall check on staging 11 of 11. Made-up data only, and all of it deleted afterwards. The payment test keeps names, photos and amounts at the shop | No lawyer or security reviewer has read it. The model for real pages isn't chosen |
| Clarity | 7/10 | One-page kit, a short onboarding table, a release checklist | No owner has read the contract or the terms. Opening balances have no screen |

## Practice

Practice: 11 of 11, as I reported it on 2026-12-31. I answered the questions on my own; my co-founder didn't check the answers.
Missed: none.

## Reflection

Mine to write, in my own words, after real users. Three lines:

- What I learned: ____
- What was hard, and how I got past it: Raqam par qaim rehna mushkil laga. Practice mein owner ne 400 kaha, maine 1,000 hi rakha aur kaha ke theek na lage to kuch na dein. *(2026-12-31, before any real owner: a practice with my co-founder, who suggested this wording and I chose it. I replace it after the real visits.)*
- What I will learn next on my own: ____

## What only I can do

- Pass the payment test: 3 of 10 new owners by 2027-01-31.
- The lawyer, the security reviewer, the sponsors, the signed contracts.
- Approve the production deploy and type its secrets.
- Run the weekly rounds.
