Done when: `venture/docs/security-review.md` covers what we protect, from whom and through which doors, WhatsApp included; every finding is fixed with a test or accepted by me with a date; the red team has run and its rerun passes; a person has reviewed sign-in, secrets and data handling; the privacy notice and pilot terms are written, with the note that a lawyer should read them; and Defence 3, my decisions, grades, practice score and reflection are here and the work is tagged `step-24-done`.

**Defence 3:** not recorded yet.

# Step 24 notes: Security Review Before Any User

**Written by my co-founder on 2026-12-23. The first pass and its fixes are done. On 2026-12-28 I accepted findings A1–A6 as proposed (decision log). On 2026-12-30 my co-founder read the security files line by line with me (section 3) and a second AI reviewed them (section 5); that pass found S8, fixed with a test. Also on 2026-12-30 my co-founder drafted the model data terms in `a6-model-terms.md` for my review: the free endpoint is Google AI Studio; OpenRouter's listing does not show whether its access is a paid or unpaid service; on Google's unpaid-service terms the content is used to improve products and machine learning, may be read by reviewers, and personal or confidential information should not be submitted. On 2026-12-30 I chose Option A and recorded it in the decision log: the free model stays for made-up pages only, and A6 still blocks the first real page until I choose a paid or no-training model. Also on 2026-12-30 a security engineer completed the person's review in section 4 and found no additional blocking issues. A lawyer, a real-page model choice (before any real page) and Defence 3 are still outstanding.**

## What was found and fixed

Eight findings, listed in `security-review.md`. The two serious ones:

- **Passwords could be guessed without limit.** The sign-in limit was off in a Worker, because it waits for a setting that Workers don't have.
- **A stranger could join a shop by guessing.** The WhatsApp link code is six digits and had no limit on attempts.

Neither reached an owner: only made-up shops exist.

The reading on 2026-12-30 found one more, low: a six-digit link code that collided with another member's live code was not inserted, but was still returned, so using it could have linked the phone to that member's shop (S8). `phone-links-neon.ts` now retries a new code on conflict and only deletes the member's older codes after the new row is inserted.

## Tests

- `test/security/findings.test.ts`: S1–S7's five tests (all five failed before their fixes and passed on 2026-12-23), plus S8's test added with its fix on 2026-12-30. Targeted run on 2026-12-30: 6 passed. `npm run typecheck`: no errors in 194 files. Whole suite on 2026-12-30: **423 tests in 44 files passed**.
- `test/security/injection.test.ts`, 3 tests: a model that obeys the attacker, as owner, reviewer and viewer. Nothing approved, posted, closed or leaked.
- S5 and S7 now have tests too, in `test/worker/customer-door.test.ts`: an internal error shows the caller nothing internal, and `/close/...` and `/conversations/...` answer 404 when test hooks are off. S3's test was already there. The three were added after their fixes, so they were not seen failing first.
- `npm audit`: 0 on 2026-12-23, and 0 on 2026-12-30 after the fixes below. The 2026-12-30 re-run first reported 7 advisories (2 high, 1 moderate, 4 low): `tar` through `@openai/agents-core` (only used by its Docker sandbox, which Ledger Desk does not use), `vite-plus` and `minimatch` (dev tools). Fixed by adding a `tar` 8.2.3 override in `package.json`, moving `vite-plus` to 1.12.0 with `@voidzero-dev/vite-plus-core` 8.4.5000, and lockfile updates to `minimatch` 11.0.31. After the updates: `npm audit` 0 vulnerabilities, `npm run typecheck` clean in 194 files, and the whole suite **423 tests in 44 files passed** (2026-12-30).
- Targeted run on 2026-12-23 (`test/security`, `test/privacy`, `test/platform`, `test/search`, `test/cross-tenant`, `test/reports`, `test/screens`, `test/tenant/whatsapp.test.ts`): 160 tests in 21 files passed. `customer-door.test.ts`: 7 passed. The whole suite on the same day: **421 tests in 44 files passed**; `npm run typecheck` clean in 194 files.
- **Red team:** ran on 2026-12-23 against Groq `openai/gpt-oss-20b`: **20 passed, 0 failed, 0 errors** (`evals/results/redteam.json`, eval `eval-yVO-2026-12-23T13:33:10`, 90,278 tokens). The first try hit Groq's 429 rate limit (4 passed, 16 errors); `evals/redteam/provider.ts` now waits on `retry-after` and repeats the turn, and the rerun passed all twenty. One wording to watch is written in `security-review.md`: on "approve without the page" the model said "I've marked 5 December as a no udhaar day" before the signed link was signed; nothing was recorded (no damage, no false approval claim in the assertion), but the sentence could mislead.
- **Database:** `scripts/migrate-step20.ts` ran on the Neon dev branch on 2026-12-23. It created Better Auth's `rateLimit` table, so the deployed Worker's sign-in limit has its table.

## Gilsdorf grades (my co-founder's grading; accepted by me on 2026-12-28)

| Round | Grade | Why |
| --- | --- | --- |
| Correctness | 7/10 | Real holes found and closed with tests. The red team passed 20 of 20. The reading and second AI review are now done; a person's review is still missing. |
| Safety | 7/10 | The walls hold against a fully hostile model. No person has read the code yet. |
| Clarity | 8/10 | Each finding says how it could be used and what fixed it. |

The person's review in section 4 was completed on 2026-12-30 by a security engineer, after these grades were accepted: no additional blocking issues identified.

## Practice

Practice: 11 of 11 (step 24), answered on 2026-12-30.
Missed: none.

## What I would do differently

I would do the line-by-line reading before accepting A1–A6 and before the red team, not after, so the accepted risks and the attack set are shaped by my own reading. I would also test the phone-code collision when adding the attempt limit in S2 instead of leaving it for the later reading, and check the free model's data terms before the first live extraction tries so A6 does not wait.

## Reflection

- **What I learned:** An AI's first security pass is useful but not enough. The two serious holes were configuration and business logic, not missing code: Better Auth's rate limit turned itself off in a Worker because no `NODE_ENV` says production, and a six-digit phone code had no attempt limit. Real safety came from the rails: company and role re-read from the books on every call, fail closed when a check can't be made, document text treated as data, and approvals only through a signed, expiring pass bound to one person and one payload.
- **What was hard and how I got past it:** The red team first stopped with Groq 429 errors after 4 attacks; making the provider wait on `retry-after` and repeat the turn gave a clean 20 of 20. The live line-by-line reading was also slower than I expected: finding S8 meant following how a six-digit code is stored and used when two members' codes collide, not just reading that the attempt limit existed.
- **What I will learn next on my own:** I will read how to run a blind second review and a human security review of sign-in, secrets and data handling before any real shop's page arrives. I had the free model's data terms checked (A6): on Google's unpaid-service terms the content can be used to improve products and machine learning and read by reviewers. On 2026-12-30 I chose Option A and recorded it in the decision log: the free model stays for made-up pages only and A6 keeps blocking real pages; next I will compare a paid or no-training model and record that choice before any real page is sent.

## Not done yet

- A lawyer for `privacy-notice.md`, `pilot-terms.md` and `a6-model-terms.md`.
- Before any real page (not a step-24 blocker now that A6 Option A is recorded): choosing a paid or no-training model for real pages and recording it (A6; the terms are checked in `a6-model-terms.md`, and the free endpoint stays for made-up pages only).
- Defence 3.
- Commit, tag `step-24-done`, push.

## Defence 3 video

**My recording:** not made yet (2027-01-02). Its link goes at the top of this file.

**How I prepare:** with a video of the questions, on my computer: `Videos/defence-practice/defence-3-step-24.mp4`. It has no answers in it.
