Done when: search answers from a shop's documents and the approved rules with the source named, stays silent when it should, never shows another shop's text, and meets the targets I set in CI.

# Step 32 notes: Search by Meaning: Answers That Cite or Abstain

**Status: I tagged this step on 2027-01-01, with parts of it still open.** They are under "What wasn't ready" below. Drafted by my co-founder on 2026-12-31, including the "Done when" sentence. I accepted its grades and decided to tag it; I haven't said that I reviewed every line.

## What is ready

- The code from 2026-12-23: documents and rules in Neon, `search_documents`, and the tests that keep shops apart.
- Added 2026-12-31: 32 made-up questions, a run with the real model, its recorded answers for CI, and `venture/product/docs/search.md`.

## What wasn't ready on 2026-12-31, and what we found

- **It isn't good enough.** At the threshold in the code, the right passage came first for 10 of 24 questions, and it stayed silent for 3 of 8. Search stayed off.
- A comment in the code said the threshold had been chosen from a measurement that wasn't in the repository. Corrected.
- CI stops the score from getting worse. It doesn't check my targets, because I hadn't set them (they are set now, below).

## 2027-01-01

- I was asked for five questions of my own and told my co-founder to write them ("tum khud 5 sawal likh do, Roman Urdu mein"). It wrote five in Roman Urdu: three the documents answer and two they don't. They are not mine, and no shopkeeper has checked them.
- With 37 questions, search as it is gets 10 of 27 right first and is silent for 5 of 10. With the question put into English first, at 0.60, it gets 20 of 27 and is silent for 9 of 10. The documents are in English, which helps.
- I chose that Claude or ChatGPT writes the question in English, for no new cost. Built test-first: the tool asks for English and for an answer in the person's own language, and a silent result asks for one more try in English.
- A chat model given the real tool sent English for nearly all of them. I chose 0.58: it finds 21 of 27 and is silent for 7 of 10, and CI holds both numbers. A new test shows that draft rules are never found. Tried in Claude by my co-founder, in my account, at my request: five of five right, each with its source or an honest "not in the documents" (`docs/search.md`). ChatGPT was tried later the same day, also five of five (`chatgpt.png`: the first and the last answer, cropped). Deployed to the dev copy with my approval, search on, made-up documents only: 11 of 11 wall checks passed.

- Tests: node 474, Worker 31, and the type check pass. The first full run had one failure: the public API file hadn't been made again after the tool's wording changed. Turning on Workers AI also made the tests open a live connection; they no longer do.
- Found on the way: nothing published the approved rules to a deployed database (`scripts/load-search.ts` does now), and the privacy notice didn't name the search model (a line is added; the lawyer hasn't read it).
- Our notes about who checked each rule, and the footnotes, are left out of search (`rulePassages` in `src/search/index.ts`). On the recorded answers the scores at 0.58 stay 21 of 27 and 7 of 10. Tests: node 475, Worker 31, and the type check pass; two deletion tests first ran out of time while the laptop was short of memory, and passed when run again. Deployed to the dev copy and the rules loaded again: 54 passages instead of 96, none of them a note. 11 of 11 wall checks passed.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-01)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7/10 | 21 of 27 known answers come first and it stays silent on 7 of 10; CI holds both. |
| Completeness | 6.5/10 | On the dev copy, and tried in Claude and ChatGPT. No question is a shopkeeper's. |

## What I would do differently

Proposed by my co-founder; I agreed on 2027-01-01: measure before turning search on, and write questions in owners' own words first.

## Practice

Practice: 11 of 11 (no misses)

Reported by me on 2027-01-01. The score is my own report; my co-founder asked for the letters and has not seen them.

## Reflection

Drafted by my co-founder at my request, from what happened in this step; I read it and agreed with it on 2027-01-01.

- **What I learned:** search by meaning has to be measured before it is trusted. As first built, it put the right passage first for 10 of 24 questions.
- **What was hard:** questions in Roman Urdu didn't find English documents well. Having Claude or ChatGPT write the question in English first took it from 10 to 21 of 27.
- **What I will learn next:** how shopkeepers really word these questions, because all 37 so far are my co-founder's.

## What only I can do

1. Questions in a shopkeeper's own words. The step asks for mine; all 37 so far are my co-founder's.
2. Done 2027-01-01: the way, the lowest score and the targets.
3. Done 2027-01-01: tried in ChatGPT (`chatgpt.png`). `claude.png`: two cropped screenshots of one chat on 2027-01-01, one cited answer above one "not in the documents".
4. Commit, tag `step-32-done`, push.
