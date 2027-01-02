# What a stranger can check (step 50)

**Draft, 2026-12-31.**

| Claim | Check it yourself |
| --- | --- |
| Shops can't reach each other's books | Run `npx vp test --run --project node test/cross-tenant test/tenant` in `venture/product/` |
| An AI can't approve anything | `test/node/door.test.ts`, `test/security/injection.test.ts` |
| Decisions are written down, with who made them | `../decision-log.md` |
| Twenty planned attacks by an AI were refused | `venture/product/evals/results/redteam.json` |

**What I did, and what the AI did:** Claude Code wrote the code and most first drafts. I talked to ten shop owners myself, set the price at PKR 1,000 and decided to hold it when an owner offers less. I am proudest of these two, because I did them myself (my words, 2027-01-02).

**What nobody can check yet:** a customer, a payment, a month closed for real.
