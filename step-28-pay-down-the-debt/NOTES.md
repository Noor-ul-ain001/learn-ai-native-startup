Done when: the audit names each weakness with its file and its effect at ten times the volume; my plan sorts them with dates; the worst are fixed with a test that failed first; CI runs types, tests, the shop walls and the tool-choice check on every push and blocks a merge; and my decisions, grades, practice score and reflection are here and the work is tagged `step-28-done`.

# Step 28 notes: Pay Down the Debt

**Written by my co-founder on 2026-12-23, waiting for my review.** CI has never run: it starts with my first push.

## What was built

- `venture/product/docs/debt-audit.md`: 16 findings. Eight are fixed.
- `debt-plan.md`: the order, proposed dates, and how to make CI block a merge.
- `.github/workflows/product.yml`.

**One change to step 20:** a written WhatsApp message now gets "I can't answer written messages yet". Before, it said it was working on it, and it wasn't.

## Tests

- `test/platform/debt.test.ts`: 4 tests. All four failed before the fixes and pass now.
- `test/platform/recorded-tool-choice.test.ts`: the recorded score is 14 of 20. My target is 18, so the check holds the line at 14; it doesn't say 14 is good.
- Run on 2026-12-23: `debt.test.ts`, `recorded-tool-choice.test.ts`, `control-plane.test.ts` and `test/cross-tenant/deletion.test.ts` together: 37 tests in 4 files passed. The wider targeted run that day: 160 tests in 21 files passed. `npm run typecheck`: no type errors in 194 files.
- CI still hasn't run: it starts with my first push.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

- Agree or change the plan and its dates.
- Push, then turn on the rule that blocks a merge.
- Say yes to the lines for `CLAUDE.md`.
- Practice score and reflection, grades, commit, tag `step-28-done`, push.
