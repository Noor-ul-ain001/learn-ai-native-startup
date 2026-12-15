# Check of step-04-agent-skills before commit

Checked on 15 December 2026 with the work-checker skill. Pass and fail come from the code's report, [`step-check.md`](step-check.md) (no AI in it, saved unedited). The leads in part 2 are your AI's reading: check each quote yourself before you act on it.

**Where it ran:** Claude Code in your fork, without `--run` (step 4 has no product).

> ⚠️ The checker's self-test passed 47 of 51 (failed: "checks venture/CLAUDE.md when the checklist names it", "a key in a git-ignored, untracked .dev.vars is not an exception", "finds a file the checklist names inside venture/", "--run reports a passing typecheck"). Treat the code half with care; each exception below was also opened by hand.

**Update, same day:** at the founder's request, the four exceptions below were fixed (grades written as "/10", a `Practice:` and `Missed:` line, test 3's details replaced with placeholders in all three copies). The re-run report, `step-check.md`, now shows 0 exceptions. Still open: commit these changes, and push the `step-04-done` tag.

## 1. What the code found (first run)

4 exceptions:

- [ ] **"no Gilsdorf round with a grade out of 10 in NOTES.md"**. Likely a format miss: the grades are there (`| Clear | 9.5 |`, `NOTES.md` line 42) but never written as "out of 10" or "/10". Check the heading or the cells say "/10".
- [ ] **"no `Practice: N of M` line"**. Likely a format miss: the score is recorded as "**Score: 9 / 11.**" (`NOTES.md` line 81). Check whether to add a line such as `Practice: 9 of 11 (missed: Domain 4, 4.2 ×2)`.
- [ ] **"has an email address"** and **"has a phone number"**, `venture/skills/interview-debrief/TESTS.md` line 56. This is test 3's input, deliberately there to be stripped (line 51: "notes containing a name, phone and email (fires, strips)"). Your notes call them made up. Check that the domain and the number aren't real ones someone could own; a placeholder domain such as `example.com` and an obviously fake number would remove the doubt.

## 2. Your AI's review: leads to check yourself

- [ ] **Fork synced.** Evidence found: `main` is 0 commits behind `upstream/main`.
- [ ] **Work committed in `venture/`, notes in `NOTES.md`.** Evidence found: commit `ff9acc0 step-04: add interview-debrief and business-or-personal skills`; only `step-check.md` (and this file) are uncommitted.
- [ ] **No secrets, personal details, customer data.** Code found no secrets; see the test 3 lead above.
- [ ] **Founder skill and expert skill, each with `SKILL.md` and `TESTS.md`.** Evidence found: `venture/skills/interview-debrief/` and `venture/skills/business-or-personal/`.
- [ ] **Every expert rule has an example and a source.** Evidence found: "*— AI expert, verified against [Income Tax Ordinance 2001 (amended up to 30.06.2026), section 20(1), FBR]*" (`business-or-personal/SKILL.md` line 39) and the worksheet in `NOTES.md` lines 57–64. Rule 6 is marked "founder policy, … not law" (line 78).
- [ ] **One missed or misused input and the rewritten description.** Evidence found: "**Round 1 (same day) failed 5 of 5:**" and "The description's triggers and exclusions were rewritten" (`business-or-personal/TESTS.md` lines 11, 15).
- [ ] **No real name, company or contact in skills or test inputs.** See the test 3 lead: the input also has a person's name and a shop name and city.
- [ ] **NOTES.md: Done when, what you did, Gilsdorf grades with evidence, what you'd do differently.** Evidence found (lines 3, 7, 32–48, 95).
- [ ] **Practice questions.** Evidence found: score and missed domains (lines 81–86); see exception 2 for the format.
- [ ] **Decision log.** Code found step 04's main decision marked as yours.
- [ ] **Reflection last.** Evidence found (lines 100–111).
- [ ] **Tagged `step-04-done` and pushed.** The tag exists locally, but `git ls-remote --tags origin step-04-done` returned nothing: the tag is **not pushed**. Commits are pushed (`main` level with `origin/main`).

## 3. Not checked

Whether the skills really load in a live session (only your `TESTS.md` records it); whether the FBR sections say what the worksheet says (your own check).

## 4. Your decisions

- [ ] Whether the test 3 name, shop, phone and email are safely fictional, or should become placeholders.
- [ ] Rules 1–6 still need a qualified accountant's signature before a customer relies on them; Rule 4's expensing threshold is open (a question for that accountant).
