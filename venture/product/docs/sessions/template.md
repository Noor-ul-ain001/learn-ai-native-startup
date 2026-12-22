# AI session template

Copy this into a new entry in `log.md` for every session that changes the product. A session starts from files, not from a long chat (step 17).

## Before starting (read first)

- [ ] `AGENTS.md` and `venture/CLAUDE.md` (hard rails: no commit/push, no personal or customer data, no keys, no invented evidence)
- [ ] `venture/product/CLAUDE.md` (architecture decisions, dependencies to avoid, never list)
- [ ] `venture/product/spec.md` (job, tools, approvals, failure cases for the slice)
- [ ] `venture/product/docs/architecture.md` (four layers, six layers, three records, slice/later marks)
- [ ] `venture/docs/scope.md` and the latest relevant rows of `venture/docs/decision-log.md`
- [ ] The approved KSoR rules named by this task in `venture/ksor/knowledge/rules/`; check `status` and cite the version
- [ ] If touching data: `venture/docs/data-permission.md` and `venture/docs/review-contract.md`
- [ ] `git status` and current branch; confirm no secrets in files and no real data in fixtures

## Session header

- Date:
- Step:
- Agent (Claude Code / Codex / other):
- Branch:
- Goal (one sentence):
- Done when (observable, testable):
- First complete slice or later? If later, which decision allows it?

## Goal and plan

- What the founder asked for:
- What I will change (files/tools):
- What I deliberately will not change:
- Decisions needed from the founder (ask one at a time; log before building if a real decision):
- Commands needing permission:
- Failure cases/tests to write first:

## What I did (record before closing the session)

- Files changed:
- Tests/evals run and exact results:
- New failure test(s) added:
- What changed in the product's behaviour:
- What did not finish / next smallest step:

## Decisions and evidence

- Decision logged (date, row summary, who decided):
- KSoR rule(s) and version relied on:
- SSoR/DSoR evidence or migration touched:
- Source/evidence links (no personal data):
- Anything that contradicts `CLAUDE.md`, the spec or scope (stop and ask; do not quietly change):

## Close-out

- [ ] Tests pass and typecheck is clean (or the gap is written above)
- [ ] No secrets, no real person's details, no customer data, no real page photo in the diff
- [ ] No commit, tag or push made by the agent; the founder reviews in GitHub Desktop
- [ ] `NOTES.md` updated if this is a step's work
- [ ] Next session's first read named:
