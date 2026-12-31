# The five tests (step 51)

**Draft, 2026-12-31. Tested with made-up shops.** The tests are explained in the academy's [guide](../../docs/universal-ai-application.md#the-five-tests).

| Test | Today | Evidence | Missing |
| --- | --- | --- | --- |
| 1. Works where customers work | Partly | `step-21`, `step-22` and `step-23` pictures; `product/docs/client-matrix.md` | My manual pass in three apps; a real shop |
| 2. Works on its own | Partly | Day pages, approvals and the close run without a chat (`product/test/worker/`) | The chat worker runs on recorded answers; WhatsApp isn't connected |
| 3. One core | Yes | One tool list for both (`product/src/tools/registry.ts`, `product/test/mcp/connector.test.ts`) | |
| 4. I own it | Partly | The rules, the books and the code are on my accounts | A move to another model isn't tried on pages |
| 5. Safe for every company | Yes, in tests | `product/test/cross-tenant/`, `product/test/tenant/`, on every push | The same check on a deployed copy (`scripts/check-walls-live.ts`) |
