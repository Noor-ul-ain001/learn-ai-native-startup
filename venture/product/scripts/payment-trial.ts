// One made-up month paid with a test card, from an approved month to "paid" (step 37), in a sandbox only.
// The books are in this program's memory: no database is touched and no real money can move.
//   Safepay: node --env-file=.dev.vars --import tsx scripts/payment-trial.ts
//   Paddle:  node --env-file=.env.paddle --import tsx scripts/payment-trial.ts paddle
// A person opens the address and types a test card that the company publishes. Never a real one.
import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { paddleSandbox } from "../src/platform/paddle.ts";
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
const usePaddle = process.argv[2] === "paddle";
const company = usePaddle ? "Paddle" : "Safepay";
const names = usePaddle ? (["PADDLE_CLIENT_TOKEN", "PADDLE_API_KEY"] as const) : (["SAFEPAY_PUBLIC_KEY", "SAFEPAY_SECRET_KEY"] as const);
const [publicKey, secretKey] = names.map((n) => (process.env[n] ?? "").trim()) as [string, string];
if (!publicKey || !secretKey) throw new Error(`Fill ${names.join(" and ")} in ${usePaddle ? ".env.paddle" : ".dev.vars"}, and save the file`);
if (usePaddle && !/^test_[A-Za-z0-9]+$/.test(publicKey)) throw new Error("PADDLE_CLIENT_TOKEN must be a sandbox token: it starts with test_");

/** Paddle's checkout opens by itself on a page that loads its script and has the payment in its address. */
const checkoutPage = (paidUrl: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Ledger Desk test payment</title><script src="https://cdn.paddle.com/paddle/v2/paddle.js"></script></head><body><h1>Ledger Desk: test payment</h1><p>A test card only, never a real one. One US cent stands for one rupee.</p><script>Paddle.Environment.set("sandbox");Paddle.Initialize({token:${JSON.stringify(publicKey)},checkout:{settings:{displayMode:"overlay",successUrl:${JSON.stringify(paidUrl)}}}});</script></body></html>`;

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
	if (usePaddle && (request.url ?? "").startsWith("/pay?")) {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(checkoutPage(`${origin}/payment`));
		return;
	}
	const page = paymentPage((request.url ?? "").includes("cancelled"));
	response.writeHead(page.status, Object.fromEntries(page.headers)).end((await page.text()).replace("Safepay", company));
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://localhost:${(server.address() as { port: number }).port}`;
const page = usePaddle ? paddleSandbox(secretKey, `${origin}/pay`) : safepay({ publicKey, secretKey });
const link = await billing.payLink(SHOP, MONTH, page, { paid: `${origin}/payment`, cancelled: `${origin}/payment?cancelled=1` }, Date.now());
if (!("url" in link)) throw new Error(link.refused);
console.log(`Open this in a browser:\n${link.url}\nWaiting for ${company} to say that it is paid...`);

let paid = false;
while (!paid && Date.now() - began < WAIT_MS) {
	await new Promise((r) => setTimeout(r, 5_000));
	// One failed question to the company doesn't end the trial.
	paid = await billing.checkPaid(SHOP, MONTH, page, Date.now()).catch((error: Error) => (console.log(error.message), false));
}
const again = await billing.payLink(SHOP, MONTH, page, { paid: origin, cancelled: origin }, Date.now());
console.log(`Paid: ${paid}. Still due: PKR ${(await billing.invoice(SHOP)).duePkr}. New work allowed: ${await billing.mayStart(SHOP, Date.now())}. A second payment: ${"url" in again ? "the same payment's address" : again.refused}`);
server.close();
process.exit(paid ? 0 : 1);
