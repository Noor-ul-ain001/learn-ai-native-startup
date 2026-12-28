# The review screen (step 22)

**Status: a draft by my co-founder (2026-12-23), reviewed and accepted as written by me on 2026-12-28 (decision log). The answers to the two questions at the end are part of that acceptance.**

## The one decision it helps with

"Is this day's page right, so it can go into the books?" Text is enough for a clean page. It isn't when a page has unclear lines and repeats: the owner must look at several lines side by side, fix some, and see what is still open. That is the moment for a screen.

## What the person sees

1. The day, and one line on where it stands: "3 lines need you", "Ready to send for approval", "Waiting for approval", "In the books".
2. **Needs you** first: each unclear line, what the worker read, why it is unsure, and fields to correct it. "Accept" appears only when the worker read all three parts (customer, amount, udhaar or payment).
3. Repeated lines as a question with two answers: "Both happened" and "Remove the second".
4. **Read clearly**: the other lines, folded into a short table. Each can still be corrected.
5. One main button at the bottom: "Send for approval", or, for a person who may approve and only once the day is waiting, "Approve" and "Reject".

Not on the screen: any total the worker added up (nothing is in the books yet), any charge or interest (rule 14 is a draft), any other shop, any crop image (crops are references until R2 is on).

## What each action calls

| Action | Tool | Shown to the model? | Role (`src/roles.ts`) |
| --- | --- | --- | --- |
| Open the screen | `review_open_questions` (`day`, optional `from`) | yes | owner, reviewer, viewer (read) |
| Accept or correct a line, answer a repeat | `save_review_draft` | no, screen only | owner |
| Send for approval | `submit_review` | no, screen only | owner |
| Approve or reject | `decide_approval` with a signed pass | no, screen only | owner, reviewer |

Hidden is not protected. Every one of these resolves the person, company and role again on the server, and the governed door checks once more.

**How the model is kept from approving.** `decide_approval` needs a signed pass that names one person, one company, one proposal and 30 minutes. The server puts the pass only in the result's `_meta`, which the MCP Apps standard keeps for the screen and out of the model's context. The model never holds it, so calling the hidden tool by name gets nowhere.

## Half-finished reviews

Accepted and corrected lines are kept as a draft in a Durable Object named `org:<orgId>:user:<userId>`, built from the sign-in, never from input. A review started in Claude continues in ChatGPT. Another person, even in the same shop, has their own draft. The draft is deleted when the day is sent for approval. It is never a record in the books.

## The text answer

The same tool always returns the whole review as text: every open line with its reason, every repeat with its question, the clear lines, the saved draft, and how to go on by text ("tell me the right values, then I use `confirm_day`"). Approving by text means opening the approval page, `/approve?p=<proposal>`, signed in: the same React component as in the chat. The model gets the address, not a pass.

## Limits

- **Payload budget: 40,000 bytes** for the screen's data. A longer page is shown in parts (`from`), and the screen says how many lines are left.
- Everything read from a page is shown as text. No HTML is ever built from it.
- Works with the keyboard alone, has visible focus and labels, and fits a 320 px phone.
- English for now, with "udhaar" and "wapsi" beside the English words. An Urdu version is my decision.

## Questions I answered (accepted 2026-12-28)

- **Who may approve a day:** a reviewer may approve a day as well as the owner, keeping the step 20 role table as built.
- **How long the pass lasts:** 30 minutes and one use, as built.
