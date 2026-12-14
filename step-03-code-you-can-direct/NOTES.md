# Step 3 notes: Code You Can Direct

**Done when:** my `matchBankLine` function in `venture/toolkit/match-bank-line/` has a SPEC.md with **at least 6 cases (2 awkward)**, tests I wrote **before** the code, `match.ts` written by the AI that passes **all tests without changing them**, and a REVIEW.md that names **at least one mistake**, all committed and tagged `step-03-done`.

## What I did

- **The function:** `matchBankLine` matches one bank line to the transaction already recorded for it, or says there is no match. It returns `matched` (one id), `several_possible` (all ids, in list order) or `no_match` (`[]`). All data is made up (a bakery's suppliers).
- **The spec:** [SPEC.md](../venture/toolkit/match-bank-line/SPEC.md) has 8 rules and 15 cases. Every rule and case is my decision; the AI typed them in and pointed out gaps. The awkward cases are 5 (two possible matches), 6 (the reference picks one), 7 (a refund must not match a payment), 8a/8b (exactly 3 days in, 4 days out), and 13a/13b (bad dates).
- **No human expert:** I chose to have the AI act as the domain expert, under the academy's rules (it gives a source, I check it, a qualified person signs before a customer relies on it). Recorded in the decision log.
- **Tests first:** I wrote every test in the chat, one case at a time, checked against the spec row (in case 2 I first copied case 1's amount and payee by mistake and fixed it). The AI pasted my tests into [match.test.ts](../venture/toolkit/match-bank-line/match.test.ts) exactly as I wrote them; for case 1 it joined my three pieces (bank line, transaction, expected result) into the `it(...)` block.
- **Failing first:** before any code, the tests failed with `Cannot find module './match.js'`.
- **How the history shows the order:**

  | Commit | What |
  |---|---|
  | `1adb092` | spec and 13 failing tests, before any code |
  | `77519aa` | the AI's `match.ts` (13/13 pass) and my REVIEW.md |
  | `3bf33f9` | rule 8 and two new failing tests (13a, 13b), before the fix |
  | `d18ce1f` | the AI's fix for rule 8: 15/15 pass |

- **The AI never changed my tests:** `git diff HEAD -- match.test.ts SPEC.md` was empty after each code change.
- **My review:** [REVIEW.md](../venture/toolkit/match-bank-line/REVIEW.md). The mistake I caught: the code used `Date.parse()` without checking that dates are in `YYYY-MM-DD` form. Running it showed `"12/18/2026"`, exactly 3 days away, gave `no_match` because of a 5-hour time-zone shift, and `"2026-02-30"` was quietly read as 2 March and gave `matched`. A business could miss a real match, or worse, get a wrong one.
- **The AI's strict review** found more: bad input from outside (a missing payee, a number as a reference, a `null` list) crashes the function; `direction` and `currency` are plain strings, so `"dr"` isn't caught; there is no test for payee spaces, +3/+4 days after, duplicate ids or an empty reference. I decided which to act on.
- **The decision (talk-it-through):** the failure that would hurt a customer most is a bad date turning into a wrong `matched`, because a wrong match is silent and a missed match goes to a person. I chose that a bad date throws an error, "so wrong information doesn't spread", and accepted the cost that one bad line can stop a run until the code that loops over all lines sets it aside. I chose to test both kinds of bad date (13a and 13b).
- **The line I must be able to explain:** `if (!(daysApart(tx.date, line.date) <= MAX_DAYS)) return false;`. In the simpler `daysApart(...) > MAX_DAYS`, `NaN > 3` is false, so a bad date would not be rejected. In the original, `NaN <= 3` is also false, and its opposite is true, so `return false` runs and the bad date is rejected.

## Still open (known gaps)

- No test for payee spaces, +3/+4 days after the bank line, two references that both match, duplicate ids, or an empty reference `""`.
- Input from outside (JSON, a bank feed) isn't checked at runtime, so a missing field still crashes the function.
- `direction` and `currency` accept any string.
- **Decided, not yet built:** an empty reference (`""`) or one of only spaces counts as no reference (decision log, 2026-12-14, "it represents a missing value"). Today the code still treats it as a reference: bank line `""`, transaction A `""`, transaction B none, otherwise equal, gives `matched [A]` instead of `several_possible [A, B]`, a silent wrong match. The spec change, my test (case 14) and the fix come in a later step, in that order.
- My tests 13a and 13b write the transaction payee as `SUNRISE PACKAGING`, while the spec rows say `Sunrise Packaging`. It doesn't change the result (rule 5 ignores case).

## Practice questions

**Score: 10 / 10.** Missed domains: none. (All ten are Domain 1, 1.2 Directing Code You Did Not Write. Answered on my own, before opening the answers.)

## Gilsdorf grades

From the end-of-step review (2026-12-14), one round. A failed test or checklist item counts for more than any grade.

| Area | Grade | Evidence |
|---|---|---|
| Correctness | 9.5 | 15/15 tests pass and the type check is clean; rules 1 to 8 each have a test; the history shows tests before code (`1adb092` before `77519aa`, `3bf33f9` before `d18ce1f`); `git diff 1adb092 HEAD -- match.test.ts` has 46 added lines and 0 removed, so no test was changed. Held back by the open empty-reference decision (listed above, not yet built) |
| Safety, tenant isolation and privacy | 9.5 | All data is made up (a bakery and its suppliers); a scan of the step's files finds no keys, tokens or email addresses; `node_modules` is git-ignored. A pure function with no stored data, so there is no way across companies here |
| Clarity | 9.5 | SPEC has a rule number for every case; every code check names its rule in a comment; REVIEW.md follows the step's checklist. Small gap: tests 13a and 13b spell the transaction payee differently from the spec rows (listed above; no effect on the result) |

## What I would do differently

- Add date-format checks and invalid-date scenarios from the beginning, since real-world bank statements and exports can contain incorrect date values.

## Reflection

- **What I learned:** I realized that I can guide AI to build software by giving it clear requirements and writing tests first, while I make the important decisions.
- **What was hard, and how I handled it:** I missed the date-validation edge case at the beginning. The review helped me find it, and next time I will include such cases in my initial specification.
- **What I want to learn next:** I want to explore agent skills and learn how to create reusable instructions that an AI worker can follow.
