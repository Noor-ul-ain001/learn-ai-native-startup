# Answers to a buyer's security questions (step 33)

**Draft, 2026-12-31.** "Gap" means the honest answer today is no.

| Question | Answer | Evidence |
| --- | --- | --- |
| Are customers' data kept apart? | Yes, in the database and again in code | `venture/product/docs/stores.md`, `test/cross-tenant/` |
| Is data encrypted on the way and at rest? | On the way, yes: HTTPS only. At rest, by our hosts, on their word | Their trust pages, in `subprocessors.md` |
| Who on your side can see our data? | The founder only, as operator | `data-permission.md` |
| Is the operator's own access recorded? | **Gap.** Direct access to the database isn't in the activity log | |
| Do you support single sign-on? | **Built, off, never tried with a real provider.** Someone from one company's provider can only join that company. The company proves its email domain first | `test/tenant/company-sign-in.test.ts` |
| Is there a second sign-in step? | **Gap** | |
| Do you record sign-ins and role changes? | Yes. Owners read them; nobody can change them | `src/platform/activity-log.ts`, `test/platform/owners-side.test.ts` |
| How long do you keep data? | **Gap.** Periods are proposed. The job that enforces them is built and switched off until I decide with a lawyer | `venture/product/docs/deletion.md` |
| Can you delete everything on request? | From our database, yes, tried on a test database on 2026-12-23. Backups follow when their window ends | `venture/product/docs/deletion.md` |
| Is our data used to train AI? | Not by us. **Gap** for the page reader: no model is chosen for real pages, so none are read | `a6-options.md` |
| Have you had a penetration test? | **Gap.** A review by me, a second AI and one engineer, and 20 AI attacks, all refused | `security-review.md` |
| Do you have backups, and have you restored one? | Yes, once, on a test copy with made-up shops (2027-01-02): every month came back line for line. **Gap:** history goes back only 6 hours, and production's backup hasn't been tried | `venture/product/docs/restore-drill.md` |
| How fast do you tell us about a breach? | **Gap.** The lawyer sets it | |
| Do you hold SOC 2 or ISO 27001? | No | `framework-review.md` |

**Which gaps cost a deal:** (my co-founder, at my request, 2027-01-01; I can change it; a guess, no buyer has said) 1. no model for real pages; 2. retention not confirmed by a lawyer; 3. no time for telling people about a breach; 4. backups go back only 6 hours; 5. no second sign-in step; 6. direct database access not recorded; 7. no outside penetration test.
