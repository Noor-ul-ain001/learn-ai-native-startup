# The demo shop, through the template (step 42)

**Filled in by my co-founder on 2027-01-02, after the shop was built (step 47), not before.** So it shows what the template would have asked, not that it was used in time.

| | |
| --- | --- |
| Who asked, and what happened to them | **No owner asked.** I wanted something to show an owner and a bigger buyer |
| Evidence: how many owners, from which file | 0. By this template's own rule it wasn't ready to build. I chose it as an exception (`../decision-log.md`, 2027-01-02) |
| What they can do afterwards | See a made-up month of four customers, and try it |
| What it must never do | Touch a shop that isn't a demo |
| How we see it worked | The next morning the four totals are the same again |
| **Shops kept apart** | It refuses a shop whose name doesn't start with `demo-shop-`, or with a member outside `@example.com`. Test: `product/test/cross-tenant/demo-shop.test.ts` |
| **Cost** | No AI call. About 80 seconds on GitHub each night |
| Which rule it follows, with its version | No approved rule is changed. Entries pass the same door as a real shop's |
| How we go back | Turn off `.github/workflows/demo-shop.yml` |
| Tests | 8, all passing on 2027-01-02 |

**What the template taught:** the second line would have stopped this, or made me say "exception" first.
