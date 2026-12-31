Done when: search answers from a shop's documents and the approved rules with the source named, stays silent when it should, never shows another shop's text, and meets the targets I set in CI.

# Step 32 notes: Search by Meaning: Answers That Cite or Abstain

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- The code from 2026-12-23: documents and rules in Neon, `search_documents`, and the tests that keep shops apart.
- Added 2026-12-31: 32 made-up questions, a run with the real model, its recorded answers for CI, and `venture/product/docs/search.md`.

## What isn't, and what we found

- **It isn't good enough.** At the threshold in the code, the right passage came first for 10 of 24 questions, and it stayed silent for 3 of 8. Search stays off.
- A comment in the code said the threshold had been chosen from a measurement that wasn't in the repository. Corrected.
- CI stops the score from getting worse. It doesn't check my targets, because I haven't set them.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

1. Write my own questions; the step asks for mine.
2. Choose the threshold or another way, and my targets, in `search.md`.
3. Try it in Claude and ChatGPT (`claude.png`, `chatgpt.png`).
4. Main decision in the decision log, practice, grades, reflection, commit, tag `step-32-done`, push.
