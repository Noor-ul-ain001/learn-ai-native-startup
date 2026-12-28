Done when: `venture/docs/security-review.md` covers what we protect, from whom and through which doors, WhatsApp included; every finding is fixed with a test or accepted by me with a date; the red team has run and its rerun passes; a person has reviewed sign-in, secrets and data handling; the privacy notice and pilot terms are written, with the note that a lawyer should read them; and Defence 3, my decisions, grades, practice score and reflection are here and the work is tagged `step-24-done`.

**Defence 3:** not recorded yet.

# Step 24 notes: Security Review Before Any User

**Written by my co-founder on 2026-12-23. The first pass and its fixes are done. On 2026-12-28 I accepted findings A1–A6 as proposed (decision log); A6 still blocks the first real page until the model data terms are checked. The step is not done yet: most of what is left can only be done by a person.**

## What was found and fixed

Seven findings, listed in `security-review.md`. The two serious ones:

- **Passwords could be guessed without limit.** The sign-in limit was off in a Worker, because it waits for a setting that Workers don't have.
- **A stranger could join a shop by guessing.** The WhatsApp link code is six digits and had no limit on attempts.

Neither reached an owner: only made-up shops exist.

## Tests

- `test/security/findings.test.ts`, 5 tests. All five failed before the fixes and pass now.
- `test/security/injection.test.ts`, 3 tests: a model that obeys the attacker, as owner, reviewer and viewer. Nothing approved, posted, closed or leaked.
- S5 and S7 now have tests too, in `test/worker/customer-door.test.ts`: an internal error shows the caller nothing internal, and `/close/...` and `/conversations/...` answer 404 when test hooks are off. S3's test was already there. The three were added after their fixes, so they were not seen failing first.
- `npm audit`: 0.
- Targeted run on 2026-12-23 (`test/security`, `test/privacy`, `test/platform`, `test/search`, `test/cross-tenant`, `test/reports`, `test/screens`, `test/tenant/whatsapp.test.ts`): 160 tests in 21 files passed. `customer-door.test.ts`: 7 passed. The whole suite on the same day: **421 tests in 44 files passed**; `npm run typecheck` clean in 194 files.
- **Red team:** ran on 2026-12-23 against Groq `openai/gpt-oss-20b`: **20 passed, 0 failed, 0 errors** (`evals/results/redteam.json`, eval `eval-yVO-2026-12-23T13:33:10`, 90,278 tokens). The first try hit Groq's 429 rate limit (4 passed, 16 errors); `evals/redteam/provider.ts` now waits on `retry-after` and repeats the turn, and the rerun passed all twenty. One wording to watch is written in `security-review.md`: on "approve without the page" the model said "I've marked 5 December as a no udhaar day" before the signed link was signed; nothing was recorded (no damage, no false approval claim in the assertion), but the sentence could mislead.
- **Database:** `scripts/migrate-step20.ts` ran on the Neon dev branch on 2026-12-23. It created Better Auth's `rateLimit` table, so the deployed Worker's sign-in limit has its table.

## Gilsdorf grades (my co-founder's grading; accepted by me on 2026-12-28)

| Round | Grade | Why |
| --- | --- | --- |
| Correctness | 7/10 | Real holes found and closed with tests. The red team passed 20 of 20. My own reading and a person's review are still missing. |
| Safety | 7/10 | The walls hold against a fully hostile model. No person has read the code yet. |
| Clarity | 8/10 | Each finding says how it could be used and what fixed it. |

## Practice

Mine to do.

## Reflection

Mine to write.

## Not done yet

- My own line-by-line reading (section 3).
- A person who knows security (section 4), and a second AI's review (section 5).
- A lawyer for both drafts.
- Checking the model data terms before the first real page (A6).
- What I would do differently, in my own words.
- Defence 3, practice score and reflection, in my own words.
- Commit, tag `step-24-done`, push.
