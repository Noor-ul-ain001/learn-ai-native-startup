# Long work in the chat (step 23)

**Status: a draft by my co-founder (2026-12-23), reviewed and accepted as written by me on 2026-12-28 (decision log). The answers to the three questions at the end are part of that acceptance.**

## What starts long work

| Tool | Why it is long | What it returns at once |
| --- | --- | --- |
| `start_close` | The month-end close waits for open days (up to 7 days), then for a person on each statement and on the close itself (up to 48 hours each) | A job ID: the step 19 Workflow's own run ID. As an MCP Task to an app that supports Tasks; as an ordinary answer to every other app |

Nothing else in the slice runs longer than a chat can wait. `submit_page_photo` takes seconds.

`get_job_status` (the fallback) and `tasks/get` read the same case file, so they can't disagree. Cancelling a task is acknowledged but doesn't stop the close: the founder's switch pauses it, and only its own time limits end it. The standard allows this.

## What the owner hears, and when

| Event | When | What it says | What it never says |
| --- | --- | --- | --- |
| `close.waiting_for_you` | The close stops for open days; and once when the first statement is ready | The month, and `days` or `statements` | A customer, an amount, a question, a link |
| `close.ready_to_approve` | Every statement is approved and the close itself waits | The month, and `close` | The same |

One notice for all the statements, not one each: a shop with thirty udhaar customers would get thirty notices. No event for "started" or "still working": nobody has to act on those.

Path: case record and outbox in one transaction → Queue → the company's own feed (`mcp_events`, forced row-level security) → `events/poll`.

## What can't be undone

| Action | The question the person answers | Where they answer it |
| --- | --- | --- |
| Closing a month (`close_month`, and the last step of `start_close`) | "Close 2026-12? 14 customers, Rs 48,200 outstanding in all. After this the month can't be changed." (example figures) | The signed-in approval page |
| Approving a statement | The statement, as shown on the page | The signed-in approval page |
| Confirming a day | The day's lines | The signed-in approval page or the review screen |

**Why the page and not a form in the chat.** My rule is that a person approves only by signed link. The MCP confirmation used here is therefore URL elicitation: the app opens the approval page. An "accepted" sent back by the app is not treated as a yes. The tool reads the books to see what the person decided.

**The sealed state.** Between the question and the answer the server keeps nothing. The context travels with the app as `requestState`: signed (HMAC), good for 10 minutes, bound to the person, the company, the tool, the month and the exact proposal.

**A right that changes mid-way.** Before each step of the close, and again just before each approval is carried out, the Workflow reads the current role of the person it acts for. Removed or demoted: it stops as `not_authorized`.

## Which app supports what

From the community-maintained MCP client matrix, read on 2026-12-23. It changes; nothing here was tried in a live app yet.

| Extension | Listed support | What happens elsewhere |
| --- | --- | --- |
| Tasks | No listed host | `start_close` answers in words with the job ID; the person asks "how is the close going?" and the model calls `get_job_status` |
| Events (Beta) | Claude Code (poll and push), ChatGPT (webhook), OpenCode (push). Ledger Desk offers poll only | The step 19 approval link, and `get_job_status` |
| URL elicitation | Not confirmed for each app | Two calls: the answer carries the page's address; after deciding, the person asks again and the tool reports the result |

## Questions I answered (accepted 2026-12-28)

1. **Day-one notice for open days:** it stands as built; the owner still hears about the open days.
2. **Reminder before 48 hours:** none for now, as built.
3. **Webhook delivery before the pilot:** not now; poll only, as built.
