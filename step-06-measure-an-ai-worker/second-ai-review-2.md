# Second AI review of step 6 (Codex), round 2

Reviewed on 2026-12-19 by Codex (codex-cli 0.177.4, `codex exec`, read-only, no shell), after fixing the points from round 1 ([`second-ai-review.md`](second-ai-review.md)). Codex was given one text bundle: the step's Submission checklist, `NOTES.md` with its Gilsdorf grades section removed, `golden/cases.jsonl`, `promptfooconfig.yaml`, `assertions/category-check.mjs`, `judge-provider.mjs`, `eval-report.md`, the step 6 rows of `venture/docs/decision-log.md`, and the output of git commands (sync, tags, tracked `.env` files, status). It did not see Claude's grades. Its answer is below, unedited.

---
## Submission checklist review

1. **Fork synced with the academy repo â€” Met.** Git output says `git rev-list --count HEAD..upstream/main: 0`; NOTES also says â€œfork synced with the academy repo â€¦ 0 commits behind `upstream/main`.â€

2. **Work committed in `venture/`, with notes in the step folder â€” Not yet.** Git status lists uncommitted Step 6 work, and `step-06-measure-an-ai-worker/NOTES.md` is untracked. The notesâ€™ â€œDone whenâ€ sentence also says the work still needs to be committed.

3. **No secrets, real personal details, or customer data committed â€” Not yet verifiable as a committed-state item.** Git output says â€œtracked `.env` files: 0,â€ and NOTES says the cases are â€œall made up.â€ But this work is not committed yet, and the contents of `secrets-check.md`, `people-check.md`, and the full changed-file set were not supplied, so I canâ€™t confirm the whole checklist item.

4. **Twenty cases, answers set by learner and expert, five held out â€” Partly met.** `cases.jsonl` contains 25 cases: 20 marked `"held_out":false` and 5 marked `"held_out":true`. NOTES says, â€œExpected answers decided by: me, with AI as domain expert,â€ and â€œc21-c25 expected answers decided by me with AI as domain expert.â€ However, NOTES also says there was â€œno human expertâ€; the answers are not verified against the cited sources yet. That may not satisfy â€œmy expertâ€ if the checklist means a human domain expert.

5. **Code checks for exact answers; judge only for the rest â€” Met in design.** `promptfooconfig.yaml` says â€œCode check first: category must matchâ€ and â€œJudge only for the reason.â€ The config runs `file://assertions/category-check.mjs` before `llm-rubric`. NOTES says the code check was tested. This review can confirm the configuration, not independently validate all code behavior.

6. **Report has score, each failure, and cost per case and job on two models â€” Met.** `eval-report.md` includes model score tables, a â€œFailures (detail)â€ section with each failure, and per-case rows containing tokens and cost. It also reports `cost/job (USD)` for models A and C.

7. **NOTES names the chosen model and why â€” Met.** NOTES says, â€œDecision â€¦ model A,â€ then gives its main-set result and comparison with model C.

8. **Defence 1 recorded and linked; second AI review without Claudeâ€™s grades â€” Not yet.** The NOTES link is still â€œ(add link here).â€ Git status shows `second-ai-review.md` exists but is untracked; its contents were not provided, so I canâ€™t verify what it says. The checklist item requires both the review and a link at the top of NOTES.

9. **Done when sentence, work done, Gilsdorf grades with evidence, and what would be done differently â€” Partly met.** NOTES starts with a â€œDone whenâ€ sentence and includes â€œWhat I didâ€ and â€œWhat I would do differently.â€ The Gilsdorf grades section is explicitly removed for this independent review, so the requested grades are missing from the supplied NOTES.

10. **Practice questions score and missed domains â€” Met.** NOTES says â€œPractice: 10/10â€ and â€œMissed: none.â€

11. **Decision log â€” Met.** The supplied `venture/docs/decision-log.md` includes many Step 6 entries, with options weighed and â€œWho decidedâ€ fields; the main model choice is attributed to â€œMe.â€

12. **Reflection ends with three lines in the learnerâ€™s own words â€” Partly met.** NOTES ends with three labeled reflection bullets covering learning, difficulty, and next learning. The supplied text does not establish whether these are the learnerâ€™s own words, and the checklist review artifacts were not included to help verify that.

13. **Tagged `step-06-done` and pushed â€” Not yet, as requested.** Git tags list through `step-05-done`; `origin/main..HEAD` is `0`, and Step 6 work is uncommitted. These are expected before commit/tag/push and are not faults at this review stage.

## Grades

- **Correctness: 7/10.** The cases distinguish known transactions from ambiguous ones, and NOTES reports clear evaluation results: model A gets 19/20 main but only 2/5 held out; model C gets 17/20 main and 4/5 held out. The learner recognizes the weak held-out result and says â€œa second run and a closer lookâ€ should come before real reliance. Iâ€™m withholding more credit because the source rules remain â€œnot yet checked,â€ there is no human expert, the chosen model fails two held-out â€œNeeds evidenceâ€ cases, and the planned results review (`npx promptfoo view`) remains unchecked.

- **Safety (tenant isolation and privacy): 7/10.** The cases are described as made up, and NOTES says the judge receives only â€œthe made-up bank line,â€ expected category and reason, worker answer, and rubric. The judge provider strips API-key and cloud-provider credentials, disables tools and MCP, and runs from a temporary directory. Git output says no tracked `.env` files. The supplied evidence does not include all changes or the secrets/person checks, and the eval still relies on a subscription login and external model providers; the privacy controls canâ€™t be independently confirmed from this excerpt.

- **Clarity: 8/10.** NOTES explains the evaluation process, model comparison, bar, caveats, and decision with supporting numbers. The report separates category correctness from reason grading. Some rough edges remain: the Defence 1 link is a placeholder; model letters in a failure heading say â€œB addedâ€ even though the comparison is A versus C; and the notes mix superseded bars and several prompt versions, which takes effort to follow.
