Done when: two shops with a named sponsor (by role) and a signed contract of success are using a production deploy; their existing balances came in through the door; feedback is recorded as structured items; at least three rounds of hear, change and measure are logged; and my grades, practice score and reflection are here and the work is tagged `step-26-done`.

# Step 26 notes: First Users

**This step is not done. There are no users, no pilots and no production deploy.** On 2026-12-23 my co-founder prepared what can be prepared without them.

## What was prepared

- **A shop's existing udhaar can come in** through the door: checked whole, approved by the owner, once.
- **A real mistake was found on the way.** Every statement began from an opening balance of zero, so from the second month on, every total would have been wrong. Balances now carry over from the last closed month, and no statement is drafted while an earlier month is open.
- **A second one:** a new customer could be given an account code already used for another customer, which would have joined two people's udhaar.
- Staging and production settings, and a release checklist (`docs/deploy.md`).
- Structured feedback, and drafts of the contract of success and the onboarding steps.

## Tests

- `test/platform/opening.test.ts`: seven kinds of broken list refused, nothing recorded before approval, once only, two months carried over.
- `test/platform/feedback.test.ts`, and two new contract tests that run on both the fake and the Postgres adapter.

## Practice

Mine to do.

## Reflection

Mine to write, after real users.

## What only I can do

- Pass the payment test: 3 of 10 new owners by 2027-01-31.
- The lawyer, the security reviewer, the sponsors, the signed contracts.
- Approve the production deploy and type its secrets.
- Run the weekly rounds.
