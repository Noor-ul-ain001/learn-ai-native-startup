# Security at Ledger Desk (step 33)

**Draft, not published. Every line below has its evidence beside it, so I can delete a line whose evidence stops being true.**

| What we say | Evidence |
| --- | --- |
| Each shop sees only its own books. The database itself refuses the rest | `test/cross-tenant/`, on every push |
| Nothing enters your books, and no month closes, until you or your reviewer approves it on our own page. A "yes" in a chat never counts | `test/node/door.test.ts`, `test/screens/approve-page.test.ts` |
| Every change is kept with who made it and when. Nobody can edit that history | `test/platform/owners-side.test.ts` |
| You can see who signed in, who has which role, and what changed | `/api/v1/audit` and `/api/v1/access-reviews`, owners only |
| You can ask us to delete your shop, and we tell you what went and what we can't reach | `venture/product/docs/deletion.md` |
| Your phone number is never kept in readable form, if you use WhatsApp | `test/contract/phone-links.contract.test.ts` |

## What we don't claim

- **We hold no security certificate.**
- **We don't make data anonymous.** Fixed rules hide phone numbers, email addresses and account numbers in the documents you let us search. They found all of those in 120 made-up texts. They don't hide names or addresses, and an account number written with spaces can be missed.
- We can't delete what WhatsApp, Claude or ChatGPT keep.
- No outside company has tested our security yet.

**Tell us about a problem:** ____ (an address I read every day).
