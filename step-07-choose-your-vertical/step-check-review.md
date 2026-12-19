# Check of step-07-choose-your-vertical before commit

Checked on 2026-12-18 with the work-checker skill. Pass and fail come from the code's report, [`step-check.md`](step-check.md) (no AI in it, saved unedited). The leads in part 2 are your AI's reading: check each quote yourself before you act on it.

**Where it ran:** Claude Code in your fork, without `--run` (step 7 has no product to typecheck or test). The checker's self-test passed 47 of 51 on this Windows machine: the 4 failures come from backslash paths and `npm.cmd` in the checker itself. Its step 7 checks (files, NOTES.md, decision log, git, secrets, people's details) ran and found the files.

## 1. What the code found

0 exceptions.

## 2. Your AI's review: leads to check yourself

One line per Submission checklist item, in the README's order:

- [ ] **Fork synced with the academy repo.** Can't tell from the files: check in GitHub Desktop (Fetch origin, and your fork's page on GitHub).
- [ ] **Work committed in `venture/`, notes in `NOTES.md`.** Evidence found: the work is in `venture/docs/vertical-decision.md`, `venture/CLAUDE.md` and `venture/docs/decision-log.md`; notes in `step-07-choose-your-vertical/NOTES.md`. Not committed yet: the code counts "26 changed or new file(s) … not committed yet", which include step 6's unfinished work.
- [ ] **No secrets, personal details or customer data.** Evidence found: the code found no key, email or phone number. The only person named is "Owner A" ("What I saw (Owner A, observed)", `venture/docs/vertical-decision.md`, line 13). Check that nothing else could identify the shop or its bazaar.
- [ ] **`vertical-decision.md` has six sections, the entry route with the four PPP questions, every score with evidence or an open question.** Evidence found: sections 1 to 6 at lines 7, 15, 32, 51, 61 and 80; the PPP table in section 6; "Total: 10 of 16 (two 2s, six 1s, no 0s). Six tests wait on evidence from steps 8 and 12; none fails." (line 30).
- [ ] **Claude argued against the vertical before you scored it; its strongest objection is answered.** Evidence found: "Claude argued against the vertical as a sceptical investor before I scored it (2026-12-18)" and "**The strongest objection:** 1, kirana owners won't pay." (lines 63 and 71), followed by "**My answer:**" with a stop line set before the results.
- [ ] **Work or software gives its reasons and what would change it.** Evidence found: "**My choice:** sell the finished work." (line 53) and "**What would change my mind:** \"agar owners khud app chalana chahein, to software bechunga\"" (line 59).
- [ ] **`venture/CLAUDE.md` describes the company; the decision log has today's decisions.** Evidence found: "## The company today (step 7, 2026-12-18)" (`venture/CLAUDE.md`, line 5); nine dated 2026-12-18 step 7 rows in `venture/docs/decision-log.md`, from line 47.
- [ ] **`NOTES.md`: Done when first, what you did, Gilsdorf grades with evidence, what you would do differently.** Evidence found: line 3 starts "**Done when:**"; "## What I did" (line 5), "## Gilsdorf grades" (line 22), "## What I would do differently" (line 32). See the leads below on whose words these are.
- [ ] **Practice questions.** Evidence found: "Practice: 11/11 (step 7, 2026-12-18)" and "Missed: none" (`NOTES.md`, lines 18 and 20). Can't tell from the files whether they were answered without AI.
- [ ] **Decision log: the main decision is yours, made before your AI argued the other side.** Evidence found: line 47, the body of work, "Me". The order (your sentence written first, the case against after it, scoring after that) is in this session, not in the files: the dates are all 2026-12-18.
- [ ] **Reflection, three lines in your own words.** Evidence found: "## Reflection" (line 36), with "score ke peeche saboot hona chahiye, raye nahi." Written from your answers to three questions.
- [ ] **Tagged `step-07-done` and pushed.** Not yet: the code reports "not tagged yet".

Then any other lead:

- [x] **"What I did" was marked as Claude's draft.** It said "*Draft by Claude from the session on 2026-12-18; check and edit it before committing.*" (`NOTES.md`, line 7). At your request after this review, the marker was removed and the text kept unchanged, so it now stands as yours: be ready to explain any line of it in your own words.
- [ ] **The "Done when" sentence was drafted by Claude.** You accepted it unchanged ("use that Done when sentence as it is"). Check: is it what you mean by done? If not, rewrite it before you commit.
- [x] **The "At a glance" stop line left out "unprompted".** It said "naming a monthly price, or no LOI" (`vertical-decision.md`, line 5), while section 5 and `venture/CLAUDE.md` say only unprompted prices count. Fixed at your request after this review: it now reads "naming a monthly price unprompted, or no LOI".
- [ ] **Step 6 and step 7 rows share `decision-log.md`.** Step 6's rows (up to row 46) are not committed yet, and step 7's start at line 47. Check: in GitHub Desktop, select lines so each step's rows go in its own commit.

## 3. Not checked

No product and no real people yet, so nothing behind sign-in, no consent records or raw notes, and no evals. Not checked: whether the fork is synced, how the practice questions were answered, and the order of decisions beyond what the session showed.

## 4. Your decisions

- [ ] Whether "What I did" and the "Done when" sentence say what you mean, in your words (`NOTES.md`).
- [ ] Whether to make B (Owner A's wholesaler) your backup route to twenty, or drop it; it is marked "Claude's suggestion, not yet decided by me" (`vertical-decision.md`, section 3). If you decide, add a dated row to `venture/docs/decision-log.md`.
- [ ] Who your committed expert for the udhaar practice is, and which data-protection lawyer reviews the rules: step 8.
