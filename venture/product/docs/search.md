# How well search by meaning works

Measured on 2026-12-31 with bge-m3 on Workers AI: 32 made-up questions, three made-up documents for shop A, one for shop B, and the 17 approved rules (`evals/retrieval.ts`). My co-founder wrote the questions and documents. The step asks me to write my own, so I add mine before I trust this.

## The short answer

**Search isn't good enough to turn on.** It is off on every deployed copy, so no one has had a wrong answer from it.

| Lowest score kept | Right passage first, of 24 | Right passage in the first four, of 24 | Silent when it should be, of 8 |
| --- | --- | --- | --- |
| 0.40 | 14 | 15 | 0 |
| 0.45 | 13 | 14 | 2 |
| **0.50 (in the code now)** | 10 | 11 | 3 |
| 0.55 | 9 | 10 | 5 |
| 0.60 | 7 | 7 | 8 |

At 0.50 it answers less than half of the questions it should, and offers a passage for five of the eight it shouldn't. No threshold gives both good answers and silence. The code said 0.50 was chosen from this measurement, but the measurement was not in the repository; that comment is corrected.

## Why

- Roman Urdu is the weakest. "Naye grahak ko udhaar de sakte hain?" doesn't find the line about new customers; the same question in Urdu script does.
- 34 of the 108 passages are the notes in our rules about who checked them and their footnotes. They crowd out the rules. Leaving them out, tried on the recorded vectors, helps by one or two questions, not more.
- A question the documents don't answer still scores up to 0.58, because every text here is about shops and udhaar.

## My choices

| Choice | What it costs |
| --- | --- |
| Keep 0.50 | Half the answers, and passages that don't answer the question |
| 0.60, mostly silent | Never offered a wrong passage for the 8 unanswerable questions, but found 7 of 24 |
| Add a second model that re-orders the first twenty | Not measured. More cost and time for each question |
| Put the question into plain English first | Not measured. The question then goes through a chat model too |
| Leave search off for the pilot | The owner asks me instead |

My choice: ____  Why: ____  My targets: right first ____ of 24, silent ____ of 8.

## What CI checks

`test/search/retrieval.test.ts` runs the same questions on the recorded vectors and fails if any of today's three scores drops. It needs no key. When a document, rule or question changes, it stops and asks for a new measurement.
