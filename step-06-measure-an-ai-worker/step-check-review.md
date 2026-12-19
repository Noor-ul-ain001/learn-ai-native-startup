# Check of step-06-measure-an-ai-worker before commit

Checked on 2026-12-19 with the work-checker skill. Pass and fail come from the code's report, [`step-check.md`](step-check.md) (no AI in it, saved unedited). The leads in part 2 are your AI's reading: check each quote yourself before you act on it.

**Where it ran:** Claude Code in your fork, without `--run` (step 6 has no `venture/product/`).

**Caveat on the code half:** the checker's self-test still fails 4 of 51 tests on this computer: "checks venture/CLAUDE.md when the checklist names it", "a key in a git-ignored, untracked .dev.vars is not an exception", "finds a file the checklist names inside venture/" and "--run reports a passing typecheck". The cause was traced on 2026-12-19: on Windows the script writes paths with `\` while the tests expect `/` (first three), and it starts `npm` without a shell, which Windows can't find as `npm.cmd` (`check.py` line 213). Neither affects a check this step uses, but the skill's rule is not to trust the code half until the self-test passes, so read part 1 with that in mind. Also fixed on 2026-12-19: the fork's `.git` sat one folder above `learn-ai-native-startup`, so earlier git results were wrong; it now sits in `learn-ai-native-startup`.

## 1. What the code found

1 exception. In the code's own words, then the likely cause:

- [ ] **"NOTES.md: no YouTube, Loom, Google Drive or Vimeo link in the first lines: this step ends a milestone and needs its defence"**. Likely because Defence 1 isn't recorded yet: "- (add link here)" (`step-06-measure-an-ai-worker/NOTES.md`, line 7).

Not checked by the code, as expected before a commit: "30 changed or new file(s) in the step folder or venture/ not committed yet" and "Tag step-06-done … not tagged yet".

## 2. Your AI's review: leads to check yourself

One line per Submission checklist item, in the README's order:

- [ ] **Fork synced with the academy repo.** Evidence missing: `git rev-list --count HEAD..upstream/main` gives `3`, so the fork is 3 commits behind `upstream/main`. Sync it in GitHub Desktop before you tag.
- [ ] **Work committed in `venture/`, notes in `NOTES.md`.** Not yet: the 30 files above, which also include step 7's work (`step-07-choose-your-vertical/`, `venture/docs/vertical-decision.md`, `venture/CLAUDE.md`). Decide whether step 6 and step 7 go in separate commits.
- [ ] **No secrets, personal details or customer data.** The code found none (`step-check.md`, Secrets and Real people's details). All bank lines are made up ("all made up (Sunrise Crumb Bakery)", `NOTES.md`, Golden set). Lead: "A Groq key was pasted into the chat (never in a file): rotation not yet confirmed" (`NOTES.md`, Gilsdorf grades, Safety). Rotate it if you haven't.
- [ ] **`golden/cases.jsonl`: twenty cases, answers set by you and your expert, five held out.** Evidence found: 25 cases, 5 with `"held_out":true` (c21-c25); "Expected answers decided by: me, with AI as domain expert" (`NOTES.md`, Golden set). Lead: 25 is more than the twenty the checklist names; say why in the defence. Lead: the same section still says each rule is "**not yet checked**" against IFRS for SMEs.
- [ ] **Code checks where exact; the judge only for the rest.** Evidence found: the category is checked in code (`assertions/category-check.mjs`) and "only the reason goes to the judge" (`venture/toolkit/tiny-worker/README.md`). In today's runs every failure was a code-check failure. Lead, still open from 2026-12-18: no agreement figure between the judge's grades and yours, only "Tested it on 2 recorded answers" (`NOTES.md`, What I did). In today's runs the code check failed 8 rows (4 for A, 4 for C), and the judge still passed the reason on 7 of them (all but A's c23); check a few judge grades yourself.
- [ ] **`eval-report.md`: score, each failure, cost per case and per job on two models.** Evidence found: "nemotron-ultra-free (A) | 19/20 … 95.0%" and "gpt-oss-20b-groq (C) | 17/20 … 85.0%" on the main set, both held-out rows, no errors (`venture/toolkit/tiny-worker/eval-report.md`, lines 14-17). Cost per job is $0.000000 on both (free tiers); "I chose not to add a notional paid-price column" (`NOTES.md`, Model comparison). Check that a $0 cost answers the checklist's cost question for you, or say so in the defence.
- [ ] **`NOTES.md` says which model you would choose, and why.** Evidence missing: "Decision (which model, why): not made yet" (`NOTES.md`, line 69). The "Done when" sentence includes "I've chosen a model with a reason in `NOTES.md`".
- [ ] **Defence 1 recorded and linked; a second AI reviewed the work without Claude's grades.** Evidence missing: "- (add link here)" (line 7) and "Not yet reviewed by a second AI" (line 85).
- [ ] **`NOTES.md` starts with "Done when", and records what you did, Gilsdorf grades with evidence, and what you'd do differently.** Evidence found: "Done when" first (line 3), "What I did", the grades table with evidence updated 2026-12-19, and four points under "What I would do differently". Lead: the Final grade column is empty and the Round 1 grades were given by Claude, not you ("Round 1 graded by Claude on 2026-12-18", line 85).
- [ ] **Practice questions.** Evidence found: "Practice: 10/10 (step 6, 2026-12-18)" and "Missed: none". Can't tell whether you answered before opening the answers.
- [ ] **Decision log.** The code found step 6's rows, marked as yours (`step-check.md`). Lead: no row yet for the main decision, which model to choose. Lead, still open: the log's key says "your suggestion I accepted" (`venture/docs/decision-log.md`, line 3); the academy's wording is "the co-founder's suggestion I accepted".
- [ ] **Reflection: three lines in your own words.** Evidence found: three lines ending the file. Lead, still open: "to avoid undefined-return errors" (`NOTES.md`, line 97) appears nowhere else in the repo; check it says what really happened.
- [ ] **Tagged `step-06-done` and pushed.** Not yet.

Then any other lead:

- [ ] **Held-out results go against the main-set results.** A 19/20 main but 2/5 held out; C 17/20 main but 4/5 held out (`eval-report.md`). Your bar ("≥ 17 of 20 main cases categorized right", `NOTES.md`) counts only the main set. Whether the held-out score counts is yours to decide before you choose.
- [ ] **Both models asked on a clear flour line.** c11 failed for both, and c21 for A: "asks for evidence on a clear line (expected 5000 Flour and Ingredients)". Worth a look before any prompt change.
- [ ] **Run files going into Git.** `golden/runs/` is now 4.7 MB with `*.orig-check.json` backups, old version folders and the failed `eval-1a.json`. Decide which go in the repo.
- [ ] **`trace.json` is modified** (`git diff --stat`: 4 lines in, 4 out). Check you mean to commit it.

## 3. Not checked

- The Defence 1 video and a second AI's review: neither exists yet.
- The evals themselves: not run again for this check (they spend quota). The results above come from the 2026-12-19 runs.
- Whether the practice questions were answered before opening the answers.
- Whether the Groq key was rotated.

## 4. Your decisions

- [ ] Whether the held-out score counts in your bar, then which model you choose and why: `NOTES.md` "Decision (which model, why)" and a new dated row in `venture/docs/decision-log.md`.
- [ ] Your Final Gilsdorf grades, after the second AI's review.
- [ ] Whether to verify the AI-expert rules against IFRS for SMEs now or before a customer relies on them.
- [ ] Which run files go into Git, and whether step 6 and step 7 are separate commits.
- [ ] Whether to report the checker's Windows bugs to the academy (an issue, no personal details).
