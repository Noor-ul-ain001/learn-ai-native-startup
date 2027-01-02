# Two workers for our own work (step 46)

**The code's contracts, written down 2026-12-31.** I approved support-triage 1.1.0 and renewal-tracker 1.1.0 on 2027-01-02. Tests: `test/company/internal-workers.test.ts`.

| Worker | Its job | May do alone | Must ask |
| --- | --- | --- | --- |
| support-triage | Sorts what shops report | Sort, write a draft answer | Another shop's data was seen; money back or a wrong charge; a wrong total; delete or copy; the shop can't work; anything it can't sort |
| renewal-tracker | Lists shops to follow up after a month, never one that said not to ask again | List, write a draft message | An open dispute; a month unpaid past its grace |

**Version 1.1.0 of support-triage, 2027-01-02.** I decided that a complaint about money comes to me at once, "kyunke paison ka mamla hai". One hour is my co-founder's reading of "at once". My co-founder also added "the shop can't work", which the code already sent to me and the contract didn't name.

**Version 1.1.0 of renewal-tracker, 2027-01-02.** I decided that a shop that said no more is left off the list, "kyunke usne khud mana kiya hai". My co-founder kept one exception: an open dispute or an unpaid month still comes to me, because that isn't asking them to buy again. Nothing in the product records the "no" yet; the worker has to be told.

Neither can send anything or touch a shop's books. They are plain rules, with no AI model.

**Not done:** they aren't on a schedule, and Ledger Desk isn't set up as its own company on the platform. The step asks for both. An alarm that reaches "the named person in time" needs a message service.
