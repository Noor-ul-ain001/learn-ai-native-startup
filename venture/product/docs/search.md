# How well search by meaning works

Measured on 2027-01-01 with bge-m3 on Workers AI: 37 made-up questions, three made-up documents for shop A, one for shop B, and the 17 approved rules (`evals/retrieval.ts`). My co-founder wrote the documents and all 37 questions. The step asks me to write my own. I asked my co-founder to write five more instead, so **no question here is in a shopkeeper's own words yet**.

## The short answer

Shopkeepers' own words, in Roman Urdu, find too little: 10 of 27 right first. I chose that **Claude or ChatGPT writes the question in English** (2027-01-01), because that needs no new model or cost. The tool now asks the app for it. Search is on for the dev copy only, since 2027-01-01, with made-up documents. It is off on staging.

On the live dev copy a new made-up shop got the approved rules, none of the other shop's documents, and silence for a helicopter licence. Each answer took about 4.7 seconds; why isn't measured yet.

`evals/retrieval-sent.ts` gave the real tool to a chat model (Llama 3.3 on Workers AI) and kept what it sent for each question. It searched for all 37, and sent the Roman Urdu ones in English except one. Search on what it sent:

| Lowest score kept | Right passage first, of 27 | Silent when it should be, of 10 |
| --- | --- | --- |
| 0.50 | 22 | 2 |
| 0.55 | 22 | 4 |
| **0.58 (my choice)** | 21 | 7 |
| 0.60 | 18 | 8 |
| 0.65 | 13 | 9 |

If an app ignores the instruction and sends Roman Urdu, search at 0.58 finds 9 of 27 and is silent for 9 of the 10 it should be: it says it doesn't know rather than guessing. It also asks the app to try once more in English.

## Tried in Claude (2027-01-01)

My co-founder asked five questions in Roman Urdu through my connector, in my Claude account, on the live dev copy and a made-up shop. Claude sent all five in English and answered in Roman Urdu.

| Question | Answer |
| --- | --- |
| Udhaar for a new customer? | No, not in the first month; cited `udhaar-policy.md` lines 1-3 |
| When do daily-wage customers pay? | Every Friday; cited lines 7-9 |
| An opened sugar packet came back | Don't take it; cited `returns-and-delivery.md` lines 1-3 |
| Is three-year-old udhaar still recoverable? | No sure answer: show the owner, with advice; cited rule 9 |
| When is the shop's rent due? | Not in the documents. Search did offer two wrong passages, and Claude saw that they don't answer |

**Seen on the way:** search also returns the notes in our rules about who checked them and when. They are for us, not for a shop, and one was the first hit for the rent question. Fixed the same day: they are no longer stored, and the dev copy went from 96 rule passages to 54. The five questions haven't been asked in Claude again since.

## Tried in ChatGPT (2027-01-01)

My co-founder asked five questions on the same five subjects in Roman Urdu, in my ChatGPT account, on the live dev copy and a made-up shop. All five were right. I didn't look at what ChatGPT sent to the tool.

| Question | Answer |
| --- | --- |
| Udhaar for a new customer? | No, not in the first month; cited `udhaar-policy.md` lines 1-3 |
| When do daily-wage customers pay? | Every Friday; cited lines 7-9 |
| An opened sugar packet came back | Don't take it; cited `returns-and-delivery.md` lines 1-3 |
| Is three-year-old udhaar still recoverable? | Perhaps, flag it to the owner and ask a lawyer; cited rules 9 and 17 |
| When is the shop's rent due? | Not in the documents |

## Other ways, measured and not taken

On an earlier, separate translation of the same questions (`evals/retrieval-options.ts`):

| Way | Lowest score kept | Right first, of 27 | Silent, of 10 |
| --- | --- | --- | --- |
| As typed | 0.50 | 10 | 5 |
| Re-ordered by a second model | 0.001 | 9 | 5 |
| English from our own model | 0.60 | 20 | 9 |
| The same, then re-ordered | 0.01 | 20 | 7 |

Leaving out the checking notes in our rules (34 of 108 passages) changed nothing. A first try at the translation was thrown away: its instruction explained the word udhaar, and the model then made most questions about udhaar.

## What these numbers don't show

- **Claude and ChatGPT were tried on five questions each.** Llama stood in for them in the table.
- **The made-up documents are in English.** Real shops may write theirs in Urdu or Roman Urdu, and that isn't measured.
- The threshold is read from the same 37 questions it is judged on, so expect new questions to do somewhat worse.
- The model sometimes leaves a shop word as it is (mazdoor, tankhwah), and then the right line is missed.
- "Silent" counts any passage offered. The app still reads it and may see that it doesn't answer.

## Why

- Roman Urdu is the weakest. "Naye grahak ko udhaar de sakte hain?" doesn't find the line about new customers; the same question in Urdu script does.
- A question the documents don't answer still scores up to 0.58, because every text here is about shops and udhaar.

## My choice

Way: the app writes the question in English. Why: "naya kharcha nahi".

Lowest score kept: 0.58. Why: "ghalat line dikhana zyada bura hai". Targets in CI: right first at least 21 of 27, silent at least 7 of 10.

My reason points to a stricter score than the one I chose, and my co-founder told me so. Over all 37 questions:

| Lowest score kept | A wrong passage comes first | Silent though the answer is there |
| --- | --- | --- |
| 0.55 | 8 | 3 |
| **0.58** | 5 | 4 |
| 0.60 | 4 | 7 |
| 0.65 | 2 | 13 |

## What CI checks

`test/search/retrieval.test.ts` runs what the chat model sent on the recorded vectors, and fails if any of today's three scores drops or if untranslated questions stop being met with silence. It needs no key. When a document, rule or question changes, it stops and asks for a new measurement.
