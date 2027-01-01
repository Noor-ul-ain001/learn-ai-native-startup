# Data the slice touches and permission requests

Written 2026-12-22 for step 17. **Status: draft for the founder to send and for the data-protection lawyer to review.** No real pilot data is accepted under this document until the conditions below are met. Never write a customer's name, phone number, shop name or other identifying detail here; use a reply ID and a shop label such as `Shop P-01`.

## Status on 2026-12-22

- **Written data permission collected: none yet.** This file records the request to send and reserves space for redacted replies.
- Any consent recorded earlier for interviews and prototype sessions (step 12/14) covered those sessions only; it is **not** permission to use photos, customer names or udhaar records in the product.
- The founder's data rule (decision log, 2026-12-20) still applies: no real photo goes in the repo; no real close starts until the work stays on the owner's own phone at the shop or a lawyer says photos may be taken; only counts go in files.
- Before any statement reaches a real customer: a data-protection lawyer and a qualified udhaar practice expert must sign the rules (review contract). Nothing in this slice sends customer messages.
- The Neon project and Cloudflare account exist; no real customer data or photos are stored in them.

## What data the slice touches

| Data | Examples (not real) | Why the slice needs it | Where it is stored | Who can see it | How long it is kept (proposed, pending lawyer) |
| --- | --- | --- | --- | --- | --- |
| Owner account and contact | Owner name, WhatsApp number, shop label, role, sign-in identity | Link the owner's phone to one shop, sign in, take approvals, send only owner-facing updates | Better Auth tables in Neon; WhatsApp/Meta account later (step 20) | The owner and the founder as service operator; Better Auth/Neon as processors | While the pilot account is active and 30 days after it closes or the owner asks for deletion; rule 17/20 records may outlast this where they are part of the shop's records |
| Page photos | Nightly photo of a handwritten udhaar page (contains customers' names/labels and amounts) | Source evidence for that day's entries and the crop beside each flag | Cloudflare R2 under `org:<orgId>:` opaque keys (slice design; not deployed yet) | The owner, the founder as service operator, and the extraction model provider through the product only; no other shop | Proposed: until the month is closed plus 90 days for audit/dispute, then deleted; owner can ask for earlier deletion after close. **Not active yet; lawyer to confirm** |
| Extracted entries, flags, corrections | Customer label, date, exact PKR amount, credit/payment, promised date, collector note, owner correction | Compute balances and statements; track what the owner reported vs what the model inferred | Neon DSoR tables and SSoR case file, under forced row-level security; no real data in repo | The owner and the founder as service operator; other shops blocked by tenant walls/RLS | Entries, statements and acknowledgments: at least until the limitation period after the last payment or acknowledgment passes (rule 17; exact period to be confirmed by a lawyer), while the account is active; corrections supersede, never erase (rule 20) |
| Statement drafts and owner decisions | Statement version, opening/credits/payments/closing total, approve/reject reason, actor role, time, rule version | Owner approval rule 6; reopened statement after rejection; audit | Neon DSoR + SSoR tables; signed-link/MCP screen shows one statement version at a time | Owner; founder as service operator; no customer access in this slice | Same as entries; rejected drafts and reasons kept with the month's case file |
| Approval/audit and evidence | Who confirmed a day or statement, when, which statement version, which KSoR rule version, door decision/evidence IDs | Prove the work and who approved it; resume after a crash; rule 20 | Neon audit/evidence tables and DO/Workflow durable state | Owner (their own shop); founder as service operator; no other shop | Same as the month's records; security/audit logs per rule 17/20 and lawyer review; no automatic deletion is running yet |
| Usage/billing | Calls, tokens, plan, payment status | Cost control and paid check later (Stripe, step 37) | Neon (usage); Stripe later | Owner (own usage), founder; processors | Not active in service-first cash test; billing records per step 37 and lawyer review |
| Synthetic test/eval data | `Customer 01`, `Rs 500`, `2026-11-03` made-up pages and entries | Tests, evals, demos without real data | Repo `venture/product/` | Anyone with the repo | Kept with the repo; contains no real personal data |
| Model inputs/outputs | Page image/text sent for extraction; extracted proposal; draft wording | Read handwriting and draft text; never authority | In memory/request logs of the configured model provider through the model layer/AI Gateway; check retention/ZDR before real photos | Provider as processor; founder for logs; owner sees the result | Provider retention per its terms; check ZDR/contract before any real photo; no key or customer content in repo logs |

**Processors and accounts:** Cloudflare (Workers, Durable Objects, Workflows, R2, AI Gateway), Neon (Postgres), the configured model provider, and later Meta/WhatsApp Cloud API (step 20) and Stripe (step 37). All product accounts are on accounts the founder controls; the host AI app (Claude/ChatGPT) owns the chat and its selected model when the owner uses face 2. Before real data is accepted, the founder checks each provider's data location, retention and zero-data-retention options with the lawyer; nothing here claims ZDR or a legal basis.

**What is never done with the data:** never sold or shared between shops; never put in the repo, tests, evals, notes, `decision-log.md` or chat; never sent to a customer in this slice; never used to train a model by the founder; never used for another customer's statement (rule 10).

## Permission request to send to a pilot owner

**Have the data-protection lawyer review this wording and the retention periods before sending it, and do not send it until the founder has approved the wording.** Adapt the greeting; do not add promises beyond this text. Send in writing (WhatsApp message or paper) and keep the owner's written reply. **Never put the owner's or their customers' names in this repo**; label the reply `P-01` etc. and redact names/numbers before saving a copy.

### English

> **Ledger Desk pilot — permission to use your shop's udhaar records**
>
> I am testing Ledger Desk, a service that turns your handwritten udhaar page into dated entries at night and prepares customer totals and statements at month-end for you to check and approve.
>
> To do this pilot I need your written permission to use:
> 1. your shop's name/contact and role as the owner;
> 2. photos of your daily handwritten udhaar pages (these show customers' names or labels and amounts);
> 3. the entries, totals and statements prepared from those pages.
>
> I will use them only to run your month-end close and improve the checks with you. They will be stored on accounts I control (Cloudflare for photos and running the worker, Neon for the records), and seen only by me as the operator and by you. They will not be shared with another shop, put in my public repo, or sent to any of your customers. Nothing is sent to a customer in this test; you approve every statement first.
>
> I will keep page photos until your month is closed plus 90 days (or delete them sooner if you ask), and keep entries, statements and approvals while your account is active and for the period required by the applicable record rules. You can stop at any time and ask me to delete your data: I give you a copy, and delete it 90 days after that, except what I must keep by law.
>
> Please reply in writing with one of these:
> - "I agree to Ledger Desk using my shop's page photos, udhaar entries, totals and statements for this pilot under the terms above."
> - "I do not agree."
>
> Name/role: ______________________  Shop label (no need for customers' names): ____________  Date: ____________
>
> Signature or written message: ______________________
>
> This is a pilot permission, not a statement that the service is legally reviewed; I will tell you before anything changes in what is used or who sees it.

### Roman Urdu

> **Ledger Desk pilot — aap ki dukaan ke udhaar record istemal karne ki ijazat**
>
> Main Ledger Desk test kar rahi/raha hoon. Ye raat ko aap ke haath se likhe udhaar page ki photo se entries banata hai, aur mahine ke aakhir mein har customer ka total aur statement taiyar karta hai jise aap check aur approve karte hain.
>
> Is pilot ke liye mujhe aap ki likhi hui ijazat chahiye ke main ye istemal karun:
> 1. aap ki dukaan ka naam/rabta aur aap ka owner role;
> 2. roz ke udhaar page ki photos (jin par customers ke naam ya labels aur raqmein hoti hain);
> 3. un pages se banne wali entries, totals aur statements.
>
> Main inhein sirf aap ka mahina close karne aur aap ke saath checks behtar karne ke liye istemal karungi. Ye mere control wale accounts par rahenge (photos aur worker ke liye Cloudflare, records ke liye Neon), aur sirf main operator ke tor par aur aap dekh sakenge. Kisi doosri dukaan ke saath share nahi honge, mere public repo mein nahi jayenge, aur aap ke kisi customer ko nahi bheje jayenge. Is test mein customer ko kuch nahi bheja jata; har statement pehle aap approve karte hain.
>
> Page photos mahina close hone ke baad 90 din tak rakhungi (ya aap kahein to pehle delete kar dungi), aur entries, statements aur approvals account chalu rehne tak aur record rules ke mutabiq zaroori arse tak. Aap kabhi bhi rok sakte hain aur data delete karne ke liye keh sakte hain, siwaye us ke jo qanoon ke mutabiq rakhna zaroori ho.
>
> Barah-e-karam likh kar jawab dein:
> - "Main ijazat deta/deti hoon ke Ledger Desk mere dukaan ki page photos, udhaar entries, totals aur statements is pilot ke liye upar di gayi shartein ke mutabiq istemal kare."
> - "Main ijazat nahi deta/deti."
>
> Naam/role: ______________________  Dukaan ka label (customers ke naam zaroori nahi): ____________  Tareekh: ____________
>
> Signature ya likha hua message: ______________________
>
> Ye pilot ki ijazat hai; is ka matlab ye nahi ke service qanooni tor par review ho chuki hai. Istemal ya dekhne wale logon mein koi tabdeeli se pehle main aap ko bataungi.

## Redacted replies

Save only a redacted copy or a link to a copy kept outside the repo; remove names, phone numbers, shop identifiers and customer details. Never write a customer's name here.

| Reply ID | Shop label (no names) | Request sent | Reply received | Scope / limits of permission | Redacted copy or location |
| --- | --- | --- | --- | --- | --- |
| P-01 | pending | not yet sent | pending | — | — |
| P-02 | pending | not yet sent | pending | — | — |
| P-03 | pending | not yet sent | pending | — | — |

**Before using any reply:** check the lawyer's review and the data rule are satisfied; check the reply names the categories above and is written; record the date and any limits the owner set. A verbal yes does not count. If an owner says no, no photo or record from that shop enters the product, and only the refusal status is kept.

## What would change this document

- The lawyer's data-protection review signs off or changes the retention, processors or wording.
- A pilot owner sets a narrower limit (for example, delete photos immediately after each close).
- A new channel or processor is added (WhatsApp/Meta, Stripe, another model provider) — update the table and request before use.
- The scope or evidence rule changes what data is needed.
