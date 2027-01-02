Done when: an owner asks for a picture of the month in Claude and ChatGPT, sees only their own approved parts and numbers, gets the same in text, and can use it with a keyboard and on a phone.

# Step 38 notes: Generative UI: The Screen Your Customer Asks For

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- `show_dashboard`: approved parts only, every number read by the server as the signed-in person. Tests for the other shop, text, size, keyboard and screen readers (2026-12-23).
- 20 requests to test the choice of parts.

## What isn't, and what we found

- 18 of 19 answered right on the free model, 2026-12-31. The 20th request got no answer from the free service that day. **On 2027-01-02 it was answered: 19 of 20 right.** The one miss is question 10, where the model listed the open days in words and drew no screen. All 20 were asked without the long-work tools (see step 34), so the set is asked once more before the score counts.
- Seen in ChatGPT on 2027-01-01 (`chatgpt.png`), on a made-up shop: the screen opened and the text answer came with it. That shop had no confirmed entries in November or December, so it showed Rs 0; a screen with figures hasn't been seen in an app yet. Not seen in Claude.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** before a real shop, screens at least 19 of 20. On 2027-01-01 it was 18 of 19, with one unanswered. 19 of 20 on 2027-01-02 reaches it, if the next recording agrees.

## Gilsdorf grades (my co-founder's proposal, 2027-01-01; not accepted by me yet)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7/10 | 18 of 19 screens right and no number from the model. |
| Completeness | 5/10 | One question unanswered; seen in ChatGPT only, with an empty shop. |

## What I would do differently

Proposed by my co-founder, not agreed by me yet: look at a screen in a real app before building more parts.

## Practice

Practice: 11 of 11

As I reported it in chat on 2027-01-02: all correct. My co-founder didn't see the scores.

## Reflection

Mine to write.

## What only I can do

1. Try it in Claude and take `claude.png` and `text.png`, with a shop that has entries.
2. Read the misses and review the target.
3. Main decision in the decision log, practice, grades, reflection, commit, tag `step-38-done`, push.
