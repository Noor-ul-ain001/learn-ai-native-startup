// One made-up month paid with a test card, from an approved month to "paid" (step 37). Safepay's sandbox
// only. The books are in this program's memory: no database is touched and no real money can move.
//   node --env-file=.dev.vars --import tsx scripts/payment-trial.ts
// A person opens the address and types a test card that Safepay publishes. Never a real one.
import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { safepay } from "../src/platform/safepay.ts";
import { neonBilling } from "../src/platform/billing.ts";
import { PLATFORM_SCHEMAS } from "../src/platform/schema.ts";
import { tenantDb } from "../src/platform/tenant-db.ts";
import { closeJob } from "../src/platform/usage.ts";
import { paymentPage } from "../src/pages/payment-page.ts";

const SHOP = "made-up-shop";
const MONTH = "2026-12";
const WAIT_MS = 15 * 60_000;
const DAY = 86_400_000;
const publicKey = (process.env.SAFEPAY_PUBLIC_KEY ?? "").trim();
const secretKey = (process.env.SAFEPAY_SECRET_KEY ?? "").trim();
if (!publicKey || !secretKey) throw new Error("Fill SAFEPAY_PUBLIC_KEY and SAFEPAY_SECRET_KEY in .dev.vars, and save the file");

const books = await PGlite.create({ extensions: { vector } });
for (const ddl of Object.values(PLATFORM_SCHEMAS)) await books.exec(ddl);
const db = tenantDb({
	query: async (text, params = []) => ({ rows: (await books.query(text, params as unknown[])).rows as Record<string, unknown>[] }),
	exec: async (text) => void (await books.exec(text)),
});
const billing = neonBilling(db);
const began = Date.now();
await billing.setPlan(SHOP, "active", null, began - 20 * DAY);
await db.in(SHOP, (q) => q("insert into usage (company_id, job, correlation_id, kind, row_key, at, outcome) values ($1,$2,'x','close_ended',$2,$3,'accepted')", [SHOP, closeJob(MONTH), began - 20 * DAY]));
await billing.chargeClosedMonth(SHOP, MONTH, began - 15 * DAY); // one day past the 14 days of grace
console.log(`The month is charged: PKR ${(await billing.invoice(SHOP)).duePkr} due. New work allowed: ${await billing.mayStart(SHOP, Date.now())}`);

const server = createServer(async (request, response) => {
	const page = paymentPage((request.url ?? "").includes("cancelled"));
	response.writeHead(page.status, Object.fromEntries(page.headers)).end(await page.text());
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://localhost:${(server.address() as { port: number }).port}`;
const page = safepay({ publicKey, secretKey });
const link = await billing.payLink(SHOP, MONTH, page, { paid: `${origin}/payment`, cancelled: `${origin}/payment?cancelled=1` }, Date.now());
if (!("url" in link)) throw new Error(link.refused);
console.log(`Open this in a browser (it lasts an hour):\n${link.url}\nWaiting for Safepay to say that it is paid...`);

let paid = false;
while (!paid && Date.now() - began < WAIT_MS) {
	await new Promise((r) => setTimeout(r, 5_000));
	// One failed question to Safepay doesn't end the trial.
	paid = await billing.checkPaid(SHOP, MONTH, page, Date.now()).catch((error: Error) => (console.log(error.message), false));
}
const again = await billing.payLink(SHOP, MONTH, page, { paid: origin, cancelled: origin }, Date.now());
console.log(`Paid: ${paid}. Still due: PKR ${(await billing.invoice(SHOP)).duePkr}. New work allowed: ${await billing.mayStart(SHOP, Date.now())}. A second payment: ${"url" in again ? "the same payment's address" : again.refused}`);
server.close();
process.exit(paid ? 0 : 1);
