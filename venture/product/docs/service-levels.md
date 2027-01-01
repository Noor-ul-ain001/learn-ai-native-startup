# What we promise, and how we would notice (step 35)

**Proposals by my co-founder, waiting for me. Measured on nothing yet: no shop uses Ledger Desk.** The numbers are the ones in `reports/service-levels.ts`, and they are counted from usage rows.

| Promise | Target | Counted as |
| --- | --- | --- |
| A page that is sent gets read | 95 in 100 | Page readings that didn't fail |
| A month closes on time | 9 in 10 within 7 days of its end, Pakistan time | Closes a person approved |
| Reading a page stays cheap | Under $0.02 for each page | The provider's cost. A missing cost is left out, never counted as zero |

An alert needs at least ten cases, so one bad page of three isn't an outage.

## Alerts

| Symptom | What tells me today | Missing |
| --- | --- | --- |
| Pages fail, closes are late, cost jumps | `serviceLevels()` marks it ALERT | **Nothing runs it on a schedule or sends it to me.** I run it by hand |
| The books can't be reached | `/status` answers 503 | Something outside Cloudflare must open `/status`, because the page is on the same Worker |
| A notice or a close didn't start | `outbox_not_handled` and `close_not_started` in the logs | I must look |

My choices: the three targets kept (my co-founder, at my request, 2027-01-01; I can change it), where an alert reaches me ____, my hours ____.

## Following one job

Every read, review, decision and close of one page or month carries the same correlation ID, in usage rows and in logs. `test/platform/usage.test.ts` proves it for a corrected page. The logs hold shop IDs, tool names and that ID, never a name or an amount. Full OpenTelemetry traces across the Worker, the objects and the Workflow aren't built.
