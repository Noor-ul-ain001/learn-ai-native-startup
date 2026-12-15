---
name: interview-debrief
description: Turns anonymized customer-interview notes into three lists — confirmed, challenged, surprised — each point with a short quote and the question that drew it out, and one line on what to ask next time. Use when the founder pastes or points to anonymized interview notes and asks for a debrief, "what did we learn", "what confirmed the problem", "what surprised you" or "what should I ask next time". Do not use for writing the interview guide before the interview, for market research reports or competitor analysis, or for notes that still contain a person's name, company name or contact details — strip those first and say so.
---

# Interview debrief

## Refuse first

If the notes contain any real name, company name, email, phone number or other
contact detail, stop: remove it (replace with "owner of a 6-person bakery"),
then say in one line what you removed. Never carry a name into the output.

## Input

Anonymized notes from one or more customer interviews: what the person said,
the question they were answering, and anything they did or hesitated over.

## Output

Three lists, in this order:

1. **Confirmed** — what the notes support that we already believed.
2. **Challenged** — what the notes contradict or weaken.
3. **Surprised** — what we did not expect.

Every point is one line:

`<claim> — "<quote, max 20 words>" (Q<n>: <the question that drew it out>)`

Then one line: **Ask next time:** <the gap these interviews left, as a question>.

## Rules

- One quote per point, short enough to read in a breath; a paraphrase is not a quote.
- A point with no question behind it goes back to the notes or is dropped — no source, no claim.
- Nothing added that the notes do not say. If a list would be empty, write "none" and say why.
- If two interviews disagree, both points stay, marked with the interview's number.
