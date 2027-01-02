# When something breaks (step 35)

**Draft, 2026-12-31; corrected after a tabletop on 2027-01-02 (`incident-drill.md`). Nobody has followed it in a real drill yet.** The drill is a friend using only this page.

First, always: write down the time and what the owner saw. Tell owners to keep the paper page: nothing they wrote is lost.

**Stopping new work today**

| How much | How |
| --- | --- |
| One shop's worker | The owner suspends it: `POST /api/v1/workers/<id>` with `{"status":"suspended"}` |
| Everything, when the last release caused it | `cf workers versions list`, then deploy the last good version |
| **The whole app, at once** | See below |

**Taking the whole app offline** (tried once on `ledger-desk-dev`, 2027-01-02: [incident-drill.md](incident-drill.md))

1. Sign in at dash.cloudflare.com, open **Workers & Pages**, and choose the Worker that the shops use.
2. Open **Domains** (or **Settings**, then **Domains & Routes**). Under **Worker URL**, turn off the switch beside **Production** (the `workers.dev` address). It asks nothing and works at once. Turn off the switch beside **Preview** too: they are two separate switches. If the app has its own domain by then, take that off too.
3. Open the app's address in a private window. It must not answer.
4. **Don't deploy to that Worker while it is off:** a deploy can turn the address on again. Try the fix on staging.

Nobody can use the app then, and WhatsApp messages don't come in. Jobs that were already waiting may still run.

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

**What to write to the owner who saw another shop's customer** (my words, 2027-01-02):

> Ghalti hamari hai, system band kar diya. Abhi mujhe nahi pata ke aap ke gaahak kisi aur ko dikhe ya nahi, subah 9 baje check karke jo sach hoga wohi bataungi.

Then ask what time it was seen. Say nothing about the other shop or its customer. Write again at the promised time, even if the answer isn't complete. The logs show which shops used the app at that time, not what each person saw: so say "could have been seen", not "was seen".

**Before turning the app on again after row 1** (my rule, 2027-01-02): two made-up shops, each with its own account, and neither sees any customer of the other. Put the fix on staging, run `scripts/check-walls-live.ts <staging address>`, and look at both lists myself. Only then turn on the shops' app, and run it there too.

**If entries were lost or spoiled:** restore into a new branch, never over the live one, within **6 hours**: after that Neon has nothing to go back to (`restore-drill.md`). Write down the time first.

After every incident: what happened, why no test caught it, and the test that now does. No names.
