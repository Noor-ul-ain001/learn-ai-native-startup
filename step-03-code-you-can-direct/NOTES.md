# Step 3 notes: Code You Can Direct

**Done when:** my `matchBankLine` function in `venture/toolkit/match-bank-line/` has a SPEC.md with **at least 6 cases (2 awkward)**, tests I wrote **before** the code, `match.ts` written by the AI that passes **all tests without changing them**, and a REVIEW.md that names **at least one mistake**, all committed and tagged `step-03-done`.

## What I did

- **The function:** `matchBankLine` matches one bank line to the transaction already recorded for it, or says there is no match. It returns `matched` (one id), `several_possible` (all ids, in list order) or `no_match` (`[]`). All data is made up (a bakery's suppliers).
- **The spec:** [SPEC.md](../venture/toolkit/match-bank-line/SPEC.md) had 8 rules and 16 cases at the tag; it now has 21, with cases 15 to 18 added by the AI after the tag (see "Gaps closed after the tag"). Every rule, and cases 1 to 14, are my decisions; the AI typed them in and pointed out gaps (it chose the made-up data for cases 13a, 13b and 14 from what we had probed). The awkward cases are 5 (two possible matches), 6 (the reference picks one), 7 (a refund must not match a payment), 8a/8b (exactly 3 days in, 4 days out), 13a/13b (bad dates) and 14 (an empty reference).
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
  | `4a7a546` | the empty-reference rule and a new failing test (case 14), before the fix |
  | `8535164` | the AI's fix for the empty reference: 16/16 pass (the commit `step-03-done` points at) |

- **The AI never changed my tests:** `git diff HEAD -- match.test.ts SPEC.md` was empty after each code change.
- **My review:** [REVIEW.md](../venture/toolkit/match-bank-line/REVIEW.md). The mistake I caught: the code used `Date.parse()` without checking that dates are in `YYYY-MM-DD` form. Running it showed `"12/18/2026"`, exactly 3 days away, gave `no_match` because of a 5-hour time-zone shift, and `"2026-02-30"` was quietly read as 2 March and gave `matched`. A business could miss a real match, or worse, get a wrong one.
- **The AI's strict review** found more: bad input from outside (a missing payee, a number as a reference, a `null` list) crashes the function; `direction` and `currency` are plain strings, so `"dr"` isn't caught; there is no test for payee spaces, +3/+4 days after, duplicate ids or an empty reference. I decided which to act on.
- **The decision (talk-it-through):** the failure that would hurt a customer most is a bad date turning into a wrong `matched`, because a wrong match is silent and a missed match goes to a person. I chose that a bad date throws an error, "so wrong information doesn't spread", and accepted the cost that one bad line can stop a run until the code that loops over all lines sets it aside. I chose to test both kinds of bad date (13a and 13b).
- **A second round of the talk-it-through,** after the date fix: the worst untested failure was then an empty reference. With bank line `""`, transaction T-117 `""` and T-118 none, otherwise equal, the code returned `matched [T-117]`: a silent wrong match. I decided an empty reference, or one of only spaces, counts as no reference, because "it represents a missing value". I wrote case 14, it failed with `matched` instead of `several_possible`, and the AI's fix made it pass.
- **The second part I must be able to explain:** rule 7's `withReference` filter doesn't compare references at all. It is still right because candidates come from `fits()`, where rule 6 has already removed every transaction whose reference differs. So rule 7 depends on rule 6: if someone removed rule 6, rule 7 would quietly pick the wrong transaction.
- **The line I must be able to explain:** `if (!(daysApart(tx.date, line.date) <= MAX_DAYS)) return false;`. In the simpler `daysApart(...) > MAX_DAYS`, `NaN > 3` is false, so a bad date would not be rejected. In the original, `NaN <= 3` is also false, and its opposite is true, so `return false` runs and the bad date is rejected.

## Gaps closed after the tag (2026-12-14)

After `step-03-done`, the AI added cases 15 to 18 to SPEC.md and the tests, in a separate `describe` block marked as added later: payee spaces (rule 5), +3/+4 days after the bank line (rule 4), two references that both match (rule 7) and a reference of only spaces (rule 6). They test rules I had already written, so they hold no new decisions. They passed on the first run with `match.ts` unchanged (21/21, type check clean), so they guard against regressions rather than catching a bug. These tests were written by the AI, not by me, so they aren't part of the "tests I wrote before the code" evidence, which stays at commit `8535164` under the tag.

## Still open (known gaps)

- Duplicate transaction ids: what should happen is a decision I haven't made yet.
- Input from outside (JSON, a bank feed) isn't checked at runtime, so a missing field still crashes the function.
- `direction` and `currency` accept any string.

## Practice questions

**Score: 10 / 10.** Missed domains: none. (All ten are Domain 1, 1.2 Directing Code You Did Not Write. Answered on my own, before opening the answers.)

Practice: 10 of 10

Missed: none

## Gilsdorf grades

From the end-of-step review (2026-12-14), updated after the second round closed both open items (the empty reference, and the payee spelling in the spec rows for 13a/13b). A failed test or checklist item counts for more than any grade.

| Area | Grade | Evidence |
|---|---|---|
| Correctness | 9.5 | At the tag (`8535164`): 16/16 tests pass and the type check is clean. Now (`c071c68`): 21/21, with cases 15 to 18 added after the tag; rules 1 to 8 and the empty-reference rule each have a test; the history shows tests before code (`1adb092` before `77519aa`, `3bf33f9` before `d18ce1f`, `4a7a546` before its fix); `git diff 1adb092 step-03-done -- match.test.ts` has 82 added lines and 0 removed (136 and 0 up to `c071c68`), so no test was ever changed. Remaining gaps are listed above |
| Safety, tenant isolation and privacy | 9.5 | All data is made up (a bakery and its suppliers); a scan of the step's files finds no keys, tokens or email addresses; `node_modules` is git-ignored. A pure function with no stored data, so there is no way across companies here |
| Clarity | 9.5 | SPEC has a rule number for every case and its rows match the tests; every code check names its rule in a comment; REVIEW.md follows the step's checklist |

## What I would do differently

- Add date-format checks and invalid-date scenarios from the beginning, since real-world bank statements and exports can contain incorrect date values.

## Reflection

- **What I learned:** I realized that I can guide AI to build software by giving it clear requirements and writing tests first, while I make the important decisions.
- **What was hard, and how I handled it:** I missed the date-validation edge case at the beginning. The review helped me find it, and next time I will include such cases in my initial specification.
- **What I want to learn next:** I want to explore agent skills and learn how to create reusable instructions that an AI worker can follow.
