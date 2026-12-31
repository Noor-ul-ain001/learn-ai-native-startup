# Step 26 pilot launch kit (working checklist, not evidence)

**Prepared by my co-founder on 2026-12-30 for me to work through. This is a checklist and draft only. No pilot exists yet: no shop has signed, no production deploy has run, and nothing in `venture/evidence/pilots/` is filled until it really happens.**

## 1. Gates before any real shop's data (from `deploy.md`, `security-review.md` and `onboarding.md`)

- [ ] Lawyer has read `privacy-notice.md`, `pilot-terms.md`, `data-permission.md` and `a6-model-terms.md`.
- [ ] A6 settled for real pages: paid or no-training model chosen and recorded in `decision-log.md`, and `models.ts` / `extraction.ts` / privacy notice updated.
- [ ] A3 settled before the first pilot owner (email verification), or a recorded decision to accept it.
- [ ] A2 settled before the first WhatsApp user, if WhatsApp is used in the pilot.
- [ ] `data-permission.md` reply recorded for each pilot shop (reply ID + shop label, no real details in Git).
- [ ] My decision-log row 2026-12-20 (3 of 10 new owners pay first) is either met or changed in the log with the reason before any production deploy for a customer.

## 2. Production deploy (I approve each step; I type every secret)

- [ ] `npm run typecheck` and `npm test` pass on the release commit.
- [ ] Cron trigger slots checked (5 free slots used?) and the `ledger-desk-prod-outbox` queue + `-dlq` exist.
- [ ] Migrations run on the right database: `migrate-step20.ts`, then `migrate-platform.ts`.
- [ ] Deploy to `ledger-desk-staging`; sign in as a made-up shop, open a review, reject one, approve one.
- [ ] Deploy to `ledger-desk-prod`; two made-up shops on production each see only their own month.
- [ ] Watch logs for `worker_error`, `usage_not_recorded` and `close_ended` for a day.
- [ ] Every secret set in my own terminal for each copy (never pasted in chat, never the same value in two copies).

## 3. Per pilot shop (repeat for shop-01 and shop-02)

- [ ] Sponsor agreed: the person who wants the result and can say yes to paying (role recorded, not name).
- [ ] One-page `contract-of-success.md` filled with the owner: result in the owner's own words, month to close, start and end date, who signs off, price after the pilot. Signed copy kept outside the repo.
- [ ] Redacted copy saved as `venture/evidence/pilots/contract-shop-01.md` / `contract-shop-02.md` (names, signatures, contact details removed).
- [ ] Onboarding steps 1–8 from `onboarding.md` done: privacy notice + pilot terms + data permission in writing, account and shop created, helper added if any, opening balances brought in and approved on the approval page, first page confirmed, MCP connector connected if the owner uses Claude or ChatGPT, day-2 and day-7 "where are you stuck?" messages written down as feedback.
- [ ] Opening-balances list handled only in production/with the owner; no copy kept in the repo, chat or email after approval.

## 4. Weekly feedback loop (at least three cycles)

For each week:

- [ ] I read the week's feedback items and weekly report first, before my co-founder sees the numbers.
- [ ] I write `venture/evidence/pilots/week-NN.md` with my own synthesis (no names or contact details).
- [ ] Weekly pilot review with my co-founder: what we learned, what we are avoiding, and one change supported by the feedback.
- [ ] Add the cycle to `venture/evidence/pilots/iteration-log.md`: what we heard, what I changed, what happened when measured.

At least three cycles must have a real change and a measured effect before Step 26 is done.

## 5. Cross-tenant proof on production

- [ ] `scripts/check-walls-live.ts` passes 11 of 11 on production with the two made-up shops it creates; no pilot shop's data is opened. Its output is saved in this step's `work/`.

## 6. Closing Step 26

- [ ] Practice questions answered on my own; score and missed domains recorded in `step-26-first-users/NOTES.md`.
- [ ] Gilsdorf grades, what I would do differently, and reflection (written after real users) in `NOTES.md`.
- [ ] Main decision recorded in `venture/docs/decision-log.md`.
- [ ] Commit, tag `step-26-done`, push.

## 7. Draft message to invite a new owner to the pilot (not sent)

Corrected 2026-12-31: the earlier draft said "aap ne pehle bataya tha", which is untrue for a new owner, and the payment test needs new owners. **Not for the payment test:** it asks for page photos, so it waits for section 1. For the test use `payment-test-kit.md`.

> Assalam-o-alaikum. Main kiryana dukaanon ke udhaar ka mahine ka hisaab band karne ki ek service test kar rahi hoon. Ye ek chhota pilot hai: aap har raat udhaar wale page ki photo bhejte hain, main agle din tak us din ka hisaab dikhati hoon, aur aap check karke confirm karte hain. Mahine ke end me har customer ka total aur statement milta hai jo aap approve karte hain. Pilot ek mahine ka hai, PKR 1,000 sirf us waqt jab mahina aap ki marzi se band ho jaye. Kya aap ek mahine ke liye ise try karna chahenge? Agar haan, to main ek safhe ka agreement bhej doongi jisme result, tareekh aur price saaf likha ho.
