// Step 37: a whole payment against a stand-in for Paddle's sandbox. No key and no network here.
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { paddleSandbox } from "../../src/platform/paddle.ts";
import { closeJob } from "../../src/platform/usage.ts";
import { controlPlane } from "./support.ts";

const MONTH = "2026-12";
const KEY = "made_up_sdbx_key";
const ID = `txn_${"a".repeat(26)}`;
const fake = { status: "ready", total: "1000", currency: "USD", http: 200 };
const sent: { url: string; body: Record<string, unknown> | null }[] = [];
const fetcher = (async (url: string, init: RequestInit) => {
	sent.push({ url, body: init.body ? JSON.parse(String(init.body)) : null });
	if (fake.http !== 200) return Response.json({ error: { code: "forbidden", detail: `no: ${KEY}` } }, { status: fake.http });
	return Response.json({ data: { id: ID, status: fake.status, details: { totals: { total: fake.total, currency_code: fake.currency } } } });
}) as unknown as typeof fetch;
const page = paddleSandbox(KEY, "http://localhost:1/pay", fetcher);
const back = { paid: "http://localhost:1/a", cancelled: "http://localhost:1/b" };

let c: Awaited<ReturnType<typeof controlPlane>>;
let shop: string;
beforeAll(async () => {
	c = await controlPlane();
	shop = c.t.companyA;
});
beforeEach(async () => {
	Object.assign(fake, { status: "ready", total: "1000", currency: "USD", http: 200 });
	sent.length = 0;
	await c.sql.query("delete from charges");
	await c.platform.billing.setPlan(shop, "active", null, 1);
	await c.db.in(shop, (q) => q("insert into usage (company_id, job, correlation_id, kind, row_key, at, outcome) values ($1,$2,'x','close_ended',$2,9,'accepted') on conflict do nothing", [shop, closeJob(MONTH)]));
	await c.platform.billing.chargeClosedMonth(shop, MONTH, 10);
});
const link = () => c.platform.billing.payLink(shop, MONTH, page, back, 20);
const check = () => c.platform.billing.checkPaid(shop, MONTH, page, 30);

describe("a payment in Paddle's sandbox", () => {
	it("goes only to the sandbox, for the exact amount, without the shop or the month", async () => {
		expect(await link()).toEqual({ url: `http://localhost:1/pay?_ptxn=${ID}` });
		expect(sent.every((s) => s.url.startsWith("https://sandbox-api.paddle.com/"))).toBe(true);
		expect(sent[0]!.body).toMatchObject({ currency_code: "USD", items: [{ quantity: 1, price: { unit_price: { amount: "1000", currency_code: "USD" }, tax_mode: "internal" } }] });
		expect(JSON.stringify(sent)).not.toContain(shop);
		expect(JSON.stringify(sent)).not.toContain(MONTH);
	});
	it("asked again, is the same payment", async () => {
		expect(await link()).toEqual(await link());
		expect(sent.length).toBe(1);
	});
	it("isn't paid until Paddle says so, and then once", async () => {
		await link();
		for (const status of ["ready", "billed", "past_due", "canceled"]) {
			fake.status = status;
			expect(await check()).toBe(false);
		}
		fake.status = "completed";
		expect(await check()).toBe(true);
		expect((await c.platform.billing.invoice(shop)).duePkr).toBe("0");
		expect(await link()).toEqual({ refused: "ALREADY_PAID" });
	});
	it("another amount or currency never counts as paid", async () => {
		await link();
		Object.assign(fake, { status: "completed", total: "999" });
		expect(await check()).toBe(false);
		Object.assign(fake, { total: "1000", currency: "EUR" });
		expect(await check()).toBe(false);
	});
	it("refuses to start when Paddle adds something to the price", async () => {
		fake.total = "1170";
		await expect(link()).rejects.toThrow("another amount");
	});
	it("refuses a live key, and its errors never repeat the key", async () => {
		expect(() => paddleSandbox("pdl_live_apikey_x", "http://localhost:1/pay", fetcher)).toThrow("sandbox");
		fake.http = 403;
		await expect(link()).rejects.toThrow(/^Paddle answered 403 forbidden$/);
	});
});
