# Step 04 — NOTES

**Done when:** both skills load for the right requests and not for
look-alikes, every expert rule has an example and a checked source, and my
notes say honestly what is still open.

## What I did (14 and 15 December 2026)

- **Founder skill, `venture/skills/interview-debrief/`:** turns anonymized
  interview notes into confirmed / challenged / surprised, each with a short
  quote and its question. Tests 5 of 5 pass, including a look-alike (an
  interview guide) that must not load it, and messy, incomplete notes (test 5).
- **Expert skill, `venture/skills/business-or-personal/`:** classifies one
  spending line as business, personal, mixed or asset. Round 1 failed 0 of 5
  (missed "which account", loaded for a sales tax return, answered from
  general knowledge); I rewrote the description and the opening, and round 2
  passed 5 of 5.
- **Sources:** with no human expert yet, I used my AI as the expert, then
  checked rules 1 to 5 and the accountant-list line against the Income Tax
  Ordinance 2001 (FBR, amended up to 30.06.2026) and marked them "AI expert,
  verified against [source]" (worksheet below).
- **Talk-it-through:** decided that the owner's word is not proof, and that
  receipt-less lines from one store on one day count as business only up to
  PKR 5,000 in total. Added as Rule 6, marked founder policy, not law, with
  worked example 6; tests 1, 6, 7, 8 and 9 pass.
- **Copies** of both skills installed in `.claude/skills/` and `.agents/skills/`.
- **Decision log:** four rows for step 4 (the skill pair, FBR as the source,
  the source check, the PKR 5,000 policy).
- **Still open:** no qualified accountant has signed the rules or Rule 6;
  Rule 4 has no value below which an item is simply expensed.

## Gilsdorf grades, out of 10 (Claude, 15 December 2026, one round)

What each area means: **Clear** — each skill's description says when to use
it and when not, so it loads for the right requests only. **Specific** —
every rule in the expert skill has a worked example and a source, and says
when to ask the accountant. **Honest** — every claim in the skills, tests and
notes matches what happened and what the source says.

| Area | Grade | Evidence |
| --- | --- | --- |
| Clear | 9.5/10 | Both skills loaded for every request they should and not for the look-alikes: `interview-debrief` 5/5, `business-or-personal` round 2 5/5 and rounds 3–4 all pass (`TESTS.md` files) |
| Specific | 9/10 | Rules 1–6 each have a worked example (example 6 added this round for Rule 6) and a source or a "founder policy" mark. Gap: Rule 4 gives no value below which an item is expensed, not capitalized; that needs an accountant's answer, so it is accepted below 9.5 and left open |
| Honest | 9.5/10 | Rules 1–5 and the accountant line marked verified only after the sections were read (worksheet below, PDF pages 84, 88, 90, 157); Rule 6 marked policy, not law; test 8's slip about s. 21(q) recorded; the Reflection line reworded to "tested", not "improved", to match test 5 |

Checks (pass or fail): all skill tests pass; no real name, company or contact
detail in any skill or test input (test 3's name and number are made up and
are there to be stripped). No second AI review: step 4 is not a milestone.

## Source check worksheet (I fill this in, from the ITO 2001 PDF on fbr.gov.pk)

Mark each row ✅ (the section says what the rule says), ✏️ (close, the rule's
wording needs changing) or ❌ (wrong section, or the section doesn't say it).
Only after ✅ do I change that rule's mark in `SKILL.md` to
`AI expert, verified against [source]`.

| # | Rule in `venture/skills/business-or-personal/SKILL.md` | Section(s) to open | What to look for | Result | Note |
| --- | --- | --- | --- | --- | --- |
| 1 | Purpose test (line 38) | s. 20(1) | Deduction allowed for expenditure incurred "wholly and exclusively" for the business | ✅ | s. 20(1) says "wholly and exclusively for the purposes of business" (PDF p. ~84) |
| 2 | Personal spending never deductible (line 44) | s. 21(h) | Personal expenditure listed as not deductible | ✅ | s. 21(h): "any personal expenditures incurred by the person". The "drawings" and "business account" lines are accounting practice, not in this section |
| 3 | Mixed use: apportion it (line 52) | s. 67(1)(b); s. 22(3) | Apportionment on a reasonable basis; depreciation limited to the business-use share | ✅ | s. 67(1)(b) "any reasonable basis"; s. 22(3) "fair proportional part" (PDF p. ~157, ~90) |
| 4 | An asset is not an expense (line 58) | s. 21(n); ss. 22–25 | Capital expenditure not deductible except through depreciation / amortisation | ✅ | s. 21(n) "of a capital nature", except Division III; s. 20(2) "useful life of more than one year" |
| 5 | Fines and penalties (line 65) | s. 21(g) | Fines or penalties for violating a law, rule or regulation not deductible | ✅ | s. 21(g) "any fine or penalty ... for the violation of any law, rule or regulation" |
| 6 | Ask the accountant: cash limit and supplier NTN (line 77) | s. 21(l); s. 21(q) | Cash payments above the limit, and purchases from suppliers outside the tax net, disallowed | ✅ | s. 21(l) Rs 250,000 per account head outside banking channel; s. 21(q) only 10% of purchases from non-NTN holders disallowed |

Checked by me (the founder), 15 December 2026, from the section text taken
from the FBR PDF (amended up to 30.06.2026). Clauses (n) and (q), whose lines
the text extraction jumbled, were checked on the page itself (PDF page 88,
printed page 69): (n) "of a capital nature", (q) "ten percent ... not National
Tax Number holders" (for agricultural produce, only purchases from a middle
man). Both match.

Check for each: (a) the section number matches in the 30.06.2026 edition,
(b) the subsection letter hasn't moved after an amendment, (c) the rule
doesn't claim more than the section says.

## Practice questions (15 December 2026)

Answered on my own, without AI, then checked against the answers.

Practice: 9 of 11

Missed: 6 and 9, both Domain 4, Building Universal AI Applications (4.2)

| Missed | My answer | Right | Domain |
| --- | --- | --- | --- |
| 6 | A | D | Domain 4, Building Universal AI Applications (4.2 How AI Workers, Skills and MCP Work) |
| 9 | B | D | Domain 4, Building Universal AI Applications (4.2 How AI Workers, Skills and MCP Work) |

What I take from the misses: (6) generic keywords make a vague skill load for
even more requests; the fix is a description that says which cases, when, and
when not, as I did between round 1 and round 2 of `business-or-personal`.
(9) an unreviewed AI summary can drop the rules that matter most; keep
every-session rules in the instructions file and move task procedures into
skills. Re-read: step 4, Key concepts.

## What I would do differently

The initial description should be tested using incomplete notes, since field
interviews commonly produce fragmented information.

## Reflection

- **What I learned:** Creating a skill requires more than writing instructions.
  The description must clearly define its purpose so the right task triggers it.
- **What was hard, and how I got past it:** The biggest challenge was handling
  incomplete interview information. I tested the skill with scattered,
  incomplete notes (`interview-debrief` test 5) instead of relying only on
  perfect, structured input; it kept only what had a quote and a question,
  so the description didn't need changing.
- **What I will learn next on my own:** I want to explore cloud
  infrastructure, understand worker deployment, learn secure secret
  management, and test row-level security in practice.
