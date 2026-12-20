# Check of step 12 before commit

Checked on 2026-12-20 with the work-checker skill. Pass and fail come from the code's report, [`step-check.md`](step-check.md) (no AI in it, saved unedited). The leads in part 2 are your AI's reading: check each quote yourself before you act on it.

**Where it ran:** Claude Code in your fork, with `--run`.

**Warning:** the checker's self-test passed 47 of 51 tests. The failed tests were: venture/CLAUDE.md check, git-ignored .dev.vars, finding a checklist file inside venture/, and the --run typecheck report. Don't fully trust the code half until this is fixed (report it in an issue on the academy repo).

## 1. What the code found

1 exception.

- [ ] **"Git: no lockfile committed: pin versions"** (beside `venture/ksor/system/site/package.json`). Likely cause: the ksor site folder was committed without its lockfile in an earlier step. Your NOTES.md already records it as pre-existing and outside this step (`NOTES.md`, line 24).

## 2. Your AI's review: leads to check yourself

- [ ] **Fork synced.** Can't tell from the files: check "Sync fork" on GitHub.
- [ ] **Work in venture/, notes in NOTES.md.** Evidence found, but 6 changed or new files are not committed yet.
- [ ] **No secrets, personal details, customer data.** The code found none in the step folder or venture/.
- [ ] **Ten interviews, anonymized, with debriefs.** Evidence found: INT-01 to INT-10, and all 10 files contain a debrief.
- [ ] **Two syntheses with for/against and Claude's balance check.** Evidence found: "## Claude's check on the balance" (`synthesis-1.md`, line 47; `synthesis-2.md`, line 48).
- [ ] **Tracker matches the files.** Evidence found: 10 rows, INT-01 to INT-10, no names or contact details (`venture/evidence/discovery-tracker.csv`).
- [ ] **Every interview is real.** Can't tell from the files: keep the consent and raw notes outside the repo, ready to show a grader privately.
- [ ] **NOTES.md: Done when, what you did, Gilsdorf grades with evidence, what you'd do differently.** Evidence found (`NOTES.md`, lines 1, 5, 20-24, 26-31).
- [ ] **Practice questions.** Evidence found: "Practice: 10/10" (`NOTES.md`, line 35). No misses, so no domains needed.
- [ ] **Decision log.** The code found step 12's entry, marked as yours.
- [ ] **Reflection: written for this step?** The three lines appear to describe step 11's work, not step 12's. Quote: "I addressed this by adding a separate Q5b instead of relying on the broader Q5" (`NOTES.md`, line 40) and "Whether shop owners are genuinely willing to spend 20 minutes discussing their business with someone unfamiliar to them" (`NOTES.md`, line 41), although ten interviews are now done. Check: rewrite them in your own words about the interviews themselves.
- [ ] **Tagged and pushed.** Not yet.

## 3. Not checked

Real people's consent and raw notes (kept by you, never in Git); whether the fork is synced.

## 4. Your decisions

- [ ] What to write in your three reflection lines.
- [ ] When to ask the untested money and sharing questions (assumptions 2 and 3) before steps 13 and 15.
