# Staging, checked from outside (2026-12-31)

`ledger-desk-staging`, first deploy. Made-up shops only.

## The wall between shops

`scripts/check-walls-live.ts`, which makes two shops and tries to cross from each into the other:

```text
ok    nobody signed in reads nothing (401)
ok    shop A opens its own list (200)
ok    shop A can't open the other's list (404)
ok    shop A naming the other shop still gets its own (200)
ok    shop A can't list the other's people (403)
ok    shop A can't switch into the other shop (403)
ok    shop B opens its own list (200)
ok    shop B can't open the other's list (404)
ok    shop B naming the other shop still gets its own (200)
ok    shop B can't list the other's people (403)
ok    shop B can't switch into the other shop (403)

11 of 11 passed on <staging address>.
Two made-up shops to delete with scripts/delete-company.ts: WxnWwsvAq0L5COQiQM27yQv2fb5Up8Qo QLY2ZUSYpbFh1uw0LVO06MpwdNyU49KA
```

## Without signing in

| Asked for | Answer |
| --- | --- |
| `/status` | 200, "Working. No problems reported." |
| `/sign-in` | 200 |
| `/.well-known/oauth-protected-resource` | 200 |
| `/api/v1/audit` | 401 |
| `/mcp` | 401 |
| `/webhooks/payments/...`, unsigned | 401 |
| `/operator/closes/stop` | 404: `OPERATOR_SECRET` isn't set |

## Not checked

A month closed on staging, the stop switch, the database under load, the screens in a browser, and page photos (no model key there).

## Later the same day

The load test ran here: 9 of 11 made-up months closed ([load report](../../venture/product/docs/load-report.md)). Afterwards every made-up shop was deleted, the two from the wall check too. The fix for the lost approval was then deployed after my yes. It worked with one made-up shop, the wall check passed again, 11 of 11, and those three shops were deleted too.
