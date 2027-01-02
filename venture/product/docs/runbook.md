# When something breaks (step 35)

**Draft, 2026-12-31. Nobody has followed it yet.** The drill is a friend using only this page.

First, always: write down the time and what the owner saw. Tell owners to keep the paper page: nothing they wrote is lost.

**Stopping new work today**

| How much | How |
| --- | --- |
| One shop's worker | The owner suspends it: `POST /api/v1/workers/<id>` with `{"status":"suspended"}` |
| Everything | `cf workers versions list`, then deploy the last good version |

**Every close at once** has its own switch: `node --import tsx scripts/closes-switch.ts <address> stop` (then `start`, or `status`). It needs `OPERATOR_SECRET` on the Worker, which only I set; until then the address answers 404. Tested on my laptop, never on a deployed copy.

**Stop pauses a close** (my choice, 2026-12-31). A running close waits before its next step, and one started while the switch is on waits too. The owner sees "Paused by Ledger Desk for now". After `start` each close goes on by itself from where it was. It looks again after 10 minutes, then after longer and longer waits, so it can take up to 4 hours.

**An approval given during a stop is kept, not carried out** (my choice, 2026-12-31). The owner's yes stays in the books and is acted on after `start`, even when the 48 hours have passed by then. The owner may ask why an approved statement isn't done yet: that is why.

What stop doesn't do:
- **It holds only months that have a close running.** If a shop has none, and the owner drafts, approves and closes in the chat, that still happens. To prevent even that, go back a version.
- It doesn't stretch the owner's 48 hours to approve, or the 7 days for open days.
- It doesn't wait for ever. After 7 days paused, the close ends, and an approval it was holding is let go, so the owner is asked again. A month has one run, so the owner then finishes it in the chat with `draft_statements`, `request_approval` and `close_month`. The same is true of a close that ran out of the day's budget.

| # | What you see | Find it | Stop it | Fix it | Tell the shops |
| --- | --- | --- | --- | --- | --- |
| 1 | **A shop saw another shop's data** | The correlation ID or the time, in the logs and `/api/v1/audit` | Go back a version at once. If it isn't clearly that, take the app offline | Write the failing test first, then the fix. Run `test/cross-tenant/` and `scripts/check-walls-live.ts` | Both shops, the same day. The lawyer first, within the hour |
| 2 | A total is wrong | The month's entries against the paper page | Ask the owner not to use that statement | A correcting entry, never an edit. Then a test with that case | That shop, with the right number |
| 3 | Pages aren't being read | Failed `page_read` rows; the model provider's status page | Nothing to stop: photos are kept | Wait or change the model setting. A real page goes only to an approved model | "Likh kar rakhein, hum baad mein parhenge" |
| 4 | Nobody can sign in, or `/status` says no | `/status`, then Neon's status page | | If Neon is down, wait. If a release caused it, go back a version | A line in `INCIDENTS` in `src/pages/status-page.ts`, then deploy |
| 5 | A month didn't close | `close_not_started` or `outbox_not_handled` in the logs | | The owner starts it again. The same month never closes twice | The shops whose month it is |

**If entries were lost or spoiled:** restore into a new branch, never over the live one, within **6 hours**: after that Neon has nothing to go back to (`restore-drill.md`). Write down the time first.

After every incident: what happened, why no test caught it, and the test that now does. No names.
