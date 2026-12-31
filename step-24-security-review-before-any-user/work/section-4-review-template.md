# Section 4 person's review — completed worksheet

**Completed from the review recorded in `venture/docs/security-review.md` section 4 on 2026-12-30 (role only, no name). Details supplied by me. Where the reviewer did not report a per-file result or a separate finding, the field stays blank.**

## 1. What this review is

A real person who knows security reads the parts of Ledger Desk that touch **sign-in, secrets and data handling**. It is not an AI review and not the founder's own line-by-line reading. It blocks every real owner's and customer's data.

- **Reviewer role (not name):** Security engineer
- **Date:** 2026-12-30
- **What they read:** Sign-in, sessions, secrets, approvals, tenant isolation, WhatsApp and MCP tools
- **What they found:** No additional blocking issues identified.
- **Repository:** this fork. The product code is in `venture/product/`. There is no real customer data in the repo. Never open or share `.dev.vars`, `.env` or any secret.

## 2. Material to read first

- `venture/docs/security-review.md`: what we protect, the threat model, findings S1–S8, accepted risks A1–A6, my reading (section 3) and the second AI review (section 5).
- `venture/docs/a6-model-terms.md`: the page-reader data terms (A6). Real pages are blocked; the free model reads made-up pages only.
- `venture/docs/privacy-notice.md` and `venture/docs/pilot-terms.md` for the data-handling promises.

## 3. Code to review (start with these)

All paths are under `venture/product/`.

| Area | Files | What to check | Reviewer result (pass / concern / not read) | Notes |
| --- | --- | --- | --- | --- |
| Sign-in and sessions | `src/auth.ts`, `src/tenant-module.ts`, `src/tenant.ts`, `src/roles.ts`, `src/mcp/route.ts` | Rate limit always on and stored in the database, not memory; session company and user come from the verified sign-in; active company matches the member row; role re-read from the database on every request; `/token` off; no tenant from tool input; removed member refused | | |
| Secrets and approvals | `src/approvals.ts`, `src/approval-decide.ts`, `src/approvals-http.ts`, `src/crypto.ts` | Signing and verification, constant-time comparison, expiry, single use, replay; decision recorded before the action; `OUTCOME_UNKNOWN` never retried; no secret in logs, client code or error text; where keys come from | | |
| Tenant isolation and evidence | `src/evidence.ts`, `src/dsor/door.ts` | Every read and write scoped to the signed-in company; row-level security and tenant policy; photo key built from company/day/hash with prefix check; hash verified before put; another shop's data refused | | |
| WhatsApp and phone linking | `src/channels/whatsapp.ts`, `src/channels/phone-links-neon.ts` | Webhook signature checked on the raw body before parsing; inbox claim released on failure; link-code attempt limit; code stored as hash; collision retry and one-time update; chat reply never approves; phone kept as HMAC | | |
| MCP tools and screens | `src/mcp/route.ts`, `src/mcp/screens.ts`, `src/mcp/long-work.ts` | Token check; role gates; hidden app-only tools not trusted; signed pass only in `_meta`; job handles bound to the caller's company and person; generic errors to callers | | |
| Data handling and model | `src/platform/models.ts`, `src/extraction.ts`; A6 terms | A real page is refused by the model policy (`NoModelAllowed`); free model is for made-up pages only; no personal data in logs; retention and deletion match the privacy notice | | |

**Questions to answer:**

1. Can a stranger sign in, guess a password, forge or replay a link, or become a member of a shop they do not belong to?
2. Can a viewer, reviewer or another shop read or change data outside their role or company?
3. Can any secret (API key, signing secret, session token) leak through code, logs, errors or a response?
4. Is personal data (names, phone numbers, amounts owed, page photos) sent anywhere it should not go, or kept longer than promised?
5. Anything else that worries you in these files?

## 4. Findings

**Reported result:** No additional blocking issues identified.

| # | Severity (High / Medium / Low) | Area | What you found (file and line if possible) | How it could be used | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F1 | | | | | |
| F2 | | | | | |
| F3 | | | | | |

## 5. Founder response (filled after the review)

| Finding | Decision (fix with test / accept in writing) | Test, commit or accepted-risk ID and revisit date | Date |
| --- | --- | --- | --- |
| F1 | | | |

## 6. Reviewer verdict

- **Reported result:** No additional blocking issues identified.
- **Verdict (tick one):**
  - [x] No blocking security problem found in the files read.
  - [ ] Blocking concerns found (listed in section 4); re-review needed after fixes.
  - [ ] Review not finished; files not read: ____________________
- **Files not read or out of scope:** not reported separately
- **Reviewer role (not name):** Security engineer
- **Date:** 2026-12-30
- **Reviewed at (commit or date):** 2026-12-30

## 7. Where the result goes

When the real review is done, add one row to `venture/docs/security-review.md` section 4:

`| Reviewer (role, not name) | Date | What they read | What they found |`

Then:
- Fix any finding with a test, or accept it in writing with a reason and a revisit date in `security-review.md`.
- Update the status line in `security-review.md` and the "Not done yet" list in `step-24-security-review-before-any-user/NOTES.md`.
- Do not remove the section 4 block until that row is filled from a real person's review.

## 8. Draft message to ask a reviewer (not sent)

> Hello — could you do a security review of the sign-in, secrets and data-handling code of a small app I am building? I have a short threat model, findings list and a checklist ready. It should take about [time]. I need you to read the code and tell me what you find; I will record your role and findings, not your name. The data is all made up for now, and no real customer data goes in until this review is done. Are you able to look, or can you suggest someone who can?
