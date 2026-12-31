# Two workers for our own work (step 46)

**The code's contracts, written down 2026-12-31. I haven't approved them.** Tests: `test/company/internal-workers.test.ts`.

| Worker | Its job | May do alone | Must ask |
| --- | --- | --- | --- |
| support-triage | Sorts what shops report | Sort, write a draft answer | Another shop's data was seen; a wrong total; delete or copy; anything it can't sort |
| renewal-tracker | Lists shops to follow up after a month | List, write a draft message | An open dispute; a month unpaid past its grace |

Neither can send anything or touch a shop's books. They are plain rules, with no AI model.

**Not done:** they aren't on a schedule, and Ledger Desk isn't set up as its own company on the platform. The step asks for both. An alarm that reaches "the named person in time" needs a message service.
