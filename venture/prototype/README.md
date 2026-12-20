# Ledger Desk prototype: the nightly page check

A prop for Step 14, built for one interaction only. It is **not the product**, has **no sign-in, database, deploy, camera, OCR, or model call**, and uses **synthetic data only**.

The prop tests whether a copy-only kirana owner can do the one nightly exchange Ledger Desk depends on: photograph the day's handwritten udhaar page, see what was read beside the photo, correct anything unclear, and confirm the day. See [`../docs/solution-concept.md`](../docs/solution-concept.md).

## Run it

No install is needed.

**Easiest:** open [`index.html`](index.html) directly in a browser.

**Or** run a local server from this folder:

```text
python -m http.server 8000
```

Then open `http://localhost:8000/` in a browser. Stop the server with `Ctrl+C`.

Everything runs offline. The prop mocks the photo and the reading result; it does not use a camera or upload anything.

## The one interaction

1. **Take photo of today's page** — opens a made-up photo of one day's handwritten register page with 14 numbered entries (synthetic).
2. The prop "reads" the page in a short scripted pause and shows **Check today's entries**.
3. The page photo stays beside the entries. Eleven entries are shown as read clearly; three entries are flagged and ask the owner to check:
   - **Line 4** — the amount is overwritten; could be Rs 120 or Rs 180.
   - **Line 8** — an ink blot hides the last customer digit; Customer 08 or Customer 09?
   - **Line 12** — repeats Customer 06 · Rs 500 from line 6; keep as a separate entry or remove the duplicate?
4. The owner answers the three checks (answers can be changed), then taps **Confirm today's entries**.
5. The summary confirms the number of entries and reminds the owner that only entries visible on the photographed page are recorded. **Start over for the next person** resets it.

All customer labels (`Customer 01` to `Customer 13`) and amounts are made up. Nothing in the prop is a real customer, shop, or record.

## Running five sessions

Do the sessions with real people from the target profile, not role-play or invented notes.

1. Open the prop fresh before each person.
2. Read the consent script from [`../docs/discovery/consent.md`](../docs/discovery/consent.md) before starting. Ask separately if you will record the screen or their voice; keep any recording outside the repo.
3. Hand them the prop with only this task: **"You've just got this on your phone. Do what you'd do."**
4. Stay quiet and watch. Note **what they did** separately from **what they said**:
   - where they paused or looked for something that was not there;
   - whether they enlarged the page; which entries they checked; what they tapped first;
   - whether they noticed or tried to correct a clear entry, or tried to do something the prop does not support;
   - how long the check took, if you timed it.
5. Keep raw session notes/recordings outside the repo. Only anonymized notes go into `venture/evidence/prototype-sessions.md`.
6. Tap **Start over for the next person** between sessions. Refresh the page if needed.

Use only the synthetic sample page. Never photograph or enter a real shop's register, real customer name, phone number, or debt into the prop.

## What the prop leaves out on purpose

- Sign-in, accounts, tenancy, a database, a server or deployment.
- Real camera capture, real OCR/AI extraction, accuracy claims or real shop photos.
- Month-end totals, statements, customer messages or dispute conversations.
- Pricing, onboarding, payments, notifications, multi-outlet consolidation, WhatsApp/SMS or an app store release.
- Any promise that the system detects an udhaar entry the owner never wrote: it records only what appears on the photographed page, and the prop says so on screen.

## Honest limits of this prop

- The extraction is **scripted** for one synthetic page. A successful run tests whether the exchange is clear and quick for an owner, not whether real handwriting can be read accurately.
- The review time is **not measured** by the prop; the 30 minutes a month in [`../docs/first-price.md`](../docs/first-price.md) is still a guess. A session timer or pilot timing is needed.
- The three flagged cases are examples chosen to provoke checking behaviour, not a representative error rate.

## Files

- `index.html` — the single-page prop
- `styles.css` — layout and styling
- `app.js` — synthetic entries, three checks, scripted reading pause, confirm and reset
- `assets/day-page.svg` — the synthetic handwritten page image (made-up `Customer 01` to `Customer 13`)
- `README.md` — this file
