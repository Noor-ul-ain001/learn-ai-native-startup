# Ledger Desk against one named framework (step 33)

**Draft by my co-founder, 2026-12-31. This is preparation. It is not a certification, an audit or a legal opinion.**

**The framework: SOC 2, security criteria (the "common criteria", CC1 to CC9).** It was my co-founder's pick, and I agreed to it on 2027-01-01 as a checklist for ourselves, not to show a buyer. No kirana owner has asked for any framework. The first people likely to ask are a wholesaler or a bookkeeping firm that would resell us, and Pakistan's own data-protection rules matter first: a lawyer must say what they are today.

The wording of each criterion is summarized, not quoted. I check it against AICPA's own text before I show this to a buyer.

| Area | Where the product meets it | Gap |
| --- | --- | --- |
| CC1 Who is responsible | `founders.md`, `review-contract.md` | One person holds every role. Nobody checks my own access |
| CC2 Telling people | `privacy-notice.md`, `pilot-terms.md`, the status page | Both texts are drafts; no lawyer has read them |
| CC3 Risks known | `security-review.md`, `stores.md` | No date on which I look again at all of them |
| CC4 Checking controls work | CI on every push, `test/cross-tenant/`, the red team of 2026-12-23 | A failing check doesn't stop a merge until I turn that on in GitHub |
| CC5 Rules in code | `src/roles.ts`, the governed door | None known |
| CC6 Access | Sign-in with rate limits, one role table, forced row-level security, monthly access review (`src/platform/activity-log.ts`) | Email addresses aren't verified (A3). No second sign-in step |
| CC7 Watching and incidents | `runbook.md`, service levels, correlation IDs | No alert reaches my phone. No incident drill. One restore drill, on `dev` (2027-01-02) |
| CC8 Changes | Tests before release, `deploy.md` | No staging copy is running yet. No second person reviews |
| CC9 Suppliers | `subprocessors.md` | The page reader for real pages isn't chosen (A6) |

## In what order I would close them

1. The lawyer reads the notice, the terms and the data permission. Nothing real starts before this.
2. A6: choose the model that reads real pages.
3. A3: verify email addresses, before the first pilot owner.
4. Turn on "required checks" in GitHub.
5. Staging, then the restore drill and the incident drill.
6. An alert that reaches me when pages fail.
