# Turning on company sign-in (step 47)

**Built and tested on 2026-12-31 against made-up providers. Off. Nothing in my evidence asks for it yet.**

1. Make its table: `node --env-file=<file> --import tsx scripts/migrate-step20.ts --sso`.
2. Set `COMPANY_SIGN_IN` to `on` in `cloudflare.config.ts` and deploy.
3. The shop's owner registers their provider. They prove the email domain with a DNS record before anyone can use it.

| Rule | Why |
| --- | --- |
| A new person joins as a viewer | The least role. The owner raises it. Kept (my co-founder, at my request, 2027-01-01) |
| Only addresses on the company's own domain get in | One company's provider can't speak for another's people |
| Someone who already works in another shop is refused | Otherwise one company's provider could open an account that reaches another's books. The cost: a bookkeeper serving several shops can't use it |
| Deleting a shop deletes its sign-in and the secret | It holds the customer's client secret |

**Not done:** no page for the owner to set it up, no real provider tried, and the older kind of provider (SAML) has no test of ours.

**Its size:** it adds 467 KB to the app, now 2,846 KB compressed. Cloudflare's free plan allows about 3,000. If it doesn't fit later, this goes first.
