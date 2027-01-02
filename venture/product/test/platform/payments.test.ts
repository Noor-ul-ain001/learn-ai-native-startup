// Step 37: paying on Safepay's page, with a stand-in for Safepay. No key and no network here.
import { createHmac } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { safepay, safepayMessage } from "../../src/platform/safepay.ts";
import { closeJob } from "../../src/platform/usage.ts";
import { controlPlane } from "./support.ts";

const MONTH = "2026-12";
const DAY = 86_400_000;
const SECRET = `shared-${crypto.randomUUID()}`;
const PUBLIC = "sec_made-up";
const sent: { url: string; headers: Headers; body: Record<string, unknown> | null }[] = [];
const fake = { state: "TRACKER_STARTED", amount: 100_000, currency: "PKR", down: false, trackers: 0 };
const fetcher = (async (url: string, init: RequestInit) => {
	sent.push({ url, headers: new Headers(init.headers), body: init.body ? JSON.parse(String(init.body)) : null });
	if (fake.down) return new Response("no", { status: 500 });
	const totals = { quote_amount: { currency: fake.currency, amount: fake.amount } };
	if (url.endsWith("/order/payments/v3/")) return Response.json({ data: { tracker: { token: `track_${crypto.randomUUID()}-${++fake.trackers}`, environment: "sandbox", state: "TRACKER_STARTED", purchase_totals: totals } } });
	if (url.endsWith("/passport/v1/token")) return Response.json({ data: `pass+${sent.length}==` });
	return Response.json({ data: { tracker: { token: url.split("/").at(-1), state: fake.state, purchase_totals: totals } } });
}) as unknown as typeof fetch;

let c: Awaited<ReturnType<typeof controlPlane>>;
let a: string;
let b: string;
beforeAll(async () => {
	c = await controlPlane(undefined, { payPage: safepay({ publicKey: PUBLIC, secretKey: "made-up" }, fetcher) });
	[a, b] = [c.t.companyA, c.t.companyB];
});
beforeEach(async () => {
	Object.assign(fake, { state: "TRACKER_STARTED", amount: 100_000, currency: "PKR", down: false, trackers: 0 });
	sent.length = 0;
	await c.sql.query("delete from disputes");
	await c.sql.query("delete from charges");
	for (const shop of [a, b]) {
		await c.platform.billing.setPlan(shop, "active", null, 1);
		await c.db.in(shop, (q) => q("insert into usage (company_id, job, correlation_id, kind, row_key, at, outcome) values ($1,$2,'x','close_ended',$2,9,'accepted') on conflict do nothing", [shop, closeJob(MONTH)]));
		expect(await c.platform.billing.chargeClosedMonth(shop, MONTH, 10)).toBe("charged");
	}
});
const post = (path: string, as = c.t.ownerA) => c.call(path, { method: "POST", as, body: "{}" });
const pay = async (as = c.t.ownerA) => new URL(((await (await post(`/billing/${MONTH}/pay`, as)).json()) as { url: string }).url);
const bill = (shop: string) => c.platform.billing.invoice(shop);
const event = (tracker: string, more: Record<string, unknown> = {}, type = "payment.succeeded") => ({ token: "evt_1", version: "2.0.0", merchant_api_key: PUBLIC, type, data: { tracker, state: "TRACKER_ENDED", amount: 100_000, currency: "PKR", metadata: {}, ...more } });
const tell = async (body: unknown, signature?: string) => {
	const raw = typeof body === "string" ? body : JSON.stringify(body);
	const r = await safepayMessage(new Request("https://x.test/webhooks/safepay", { method: "POST", body: raw, headers: { "x-sfpy-signature": signature ?? createHmac("sha512", SECRET).update(raw).digest("hex") } }), { secret: SECRET, publicKey: PUBLIC, billing: c.platform.billing, now: () => 50 });
	return { status: r.status, body: (await r.json()) as { result?: string } };
};

describe("the payment page's address", () => {
	it("is Safepay's sandbox, for the exact amount, and tells Safepay neither the shop nor the month", async () => {
		const url = await pay();
		expect(url.origin + url.pathname).toBe("https://sandbox.api.getsafepay.com/embedded/");
		expect(url.searchParams.get("environment")).toBe("sandbox");
		expect(url.searchParams.get("tbt")).toMatch(/^pass\+\d+==$/);
		expect(sent[0]!.body).toMatchObject({ amount: 100_000, currency: "PKR", mode: "payment", include_fees: false });
		expect(sent[0]!.headers.get("x-sfpy-merchant-secret")).toBe("made-up");
		expect(JSON.stringify(sent.map((s) => s.body))).not.toContain(a);
		expect(JSON.stringify(sent.map((s) => s.body))).not.toContain(MONTH);
		expect(url.href).not.toContain("made-up");
	});
	it("asked again, or twice at once, is the same payment", async () => {
		const links = [...(await Promise.all([pay(), pay()])), await pay()];
		expect(new Set(links.map((u) => u.searchParams.get("tracker"))).size).toBe(1);
	});
	it("only the owner gets one, and only for a month of their own that was charged", async () => {
		for (const who of [c.t.viewerA, c.t.reviewerA]) for (const end of ["pay", "check"]) expect((await post(`/billing/${MONTH}/${end}`, who)).status).toBe(403);
		expect((await post("/billing/2026-11/pay")).status).toBe(404);
		await c.sql.query("delete from charges where company_id = $1", [a]);
		expect((await post(`/billing/${MONTH}/pay`)).status).toBe(404);
		expect(sent).toEqual([]);
	});
	it("isn't given while a dispute is open, or after it was upheld", async () => {
		await c.platform.billing.dispute(a, MONTH, "u", "wrong", 11);
		expect(await (await post(`/billing/${MONTH}/pay`)).json()).toEqual({ code: "IN_DISPUTE" });
		await c.platform.billing.settleDispute(a, MONTH, "upheld", 12);
		expect(await (await post(`/billing/${MONTH}/pay`)).json()).toEqual({ code: "NOTHING_OWED" });
	});
	it("Safepay down, or asking another amount: no address, nothing saved, and the next try works", async () => {
		fake.down = true;
		await expect(post(`/billing/${MONTH}/pay`)).rejects.toThrow("Safepay answered 500");
		Object.assign(fake, { down: false, amount: 1 });
		await expect(post(`/billing/${MONTH}/pay`)).rejects.toThrow("another amount");
		fake.amount = 100_000;
		expect((await pay()).searchParams.get("tracker")).toMatch(/^track_/);
	});
});

describe("Safepay's message", () => {
	it("marks the month as paid once, for that shop only, and lets its work go on", async () => {
		const tracker = (await pay()).searchParams.get("tracker")!;
		await pay(c.t.ownerB);
		expect(await c.platform.billing.mayStart(a, 10 + 20 * DAY)).toBe(false);
		expect((await tell(event(tracker))).body).toEqual({ result: "paid" });
		expect((await tell(event(tracker))).body).toEqual({ result: "already" });
		expect(await bill(a)).toEqual({ lines: [{ month: MONTH, amountPkr: "1000", credited: false, paid: true }], duePkr: "0" });
		expect((await bill(b)).duePkr).toBe("1000");
		expect(await c.platform.billing.mayStart(a, 10 + 20 * DAY)).toBe(true);
		expect(await c.platform.billing.mayStart(b, 10 + 20 * DAY)).toBe(false);
		expect(await (await post(`/billing/${MONTH}/pay`)).json()).toEqual({ code: "ALREADY_PAID" });
		expect(await c.platform.billing.sendCharges({ charge: async () => { throw new Error("must not be sent"); } }, 60)).toBe(0);
	});
	it("with a wrong, missing or other signature, or a body changed after signing, changes nothing", async () => {
		const tracker = (await pay()).searchParams.get("tracker")!;
		const body = JSON.stringify(event(tracker));
		const other = createHmac("sha512", "another secret").update(body).digest("hex");
		const ofAnother = createHmac("sha512", SECRET).update(JSON.stringify(event("track_other-one"))).digest("hex");
		for (const signature of ["", "0".repeat(128), other, ofAnother]) expect((await tell(body, signature)).status).toBe(401);
		expect((await tell("not json", "x")).status).toBe(401);
		expect((await bill(a)).duePkr).toBe("1000");
	});
	it("with another amount, currency, account or payment doesn't pay the month", async () => {
		const tracker = (await pay()).searchParams.get("tracker")!;
		expect((await tell(event(tracker, { amount: 1000 }))).body).toEqual({ result: "wrong_amount" });
		expect((await tell(event(tracker, { currency: "USD" }))).body).toEqual({ result: "wrong_amount" });
		expect((await tell(event("track_never-started"))).body).toEqual({ result: "unknown" });
		expect((await tell({ ...event(tracker), merchant_api_key: "sec_other" })).status).toBe(400);
		expect((await tell(event(tracker, { state: "TRACKER_ENROLLED" }))).status).toBe(400);
		expect((await bill(a)).duePkr).toBe("1000");
	});
	it("that a try failed leaves the month unpaid, and the next try can pay it", async () => {
		const tracker = (await pay()).searchParams.get("tracker")!;
		expect((await tell(event(tracker, { state: "TRACKER_ENROLLED" }, "payment.failed"))).body).toEqual({ result: "noted" });
		expect((await bill(a)).duePkr).toBe("1000");
		expect((await tell(event(tracker))).body).toEqual({ result: "paid" });
	});
	it("is answered without the payment's number, the shop or the payer", async () => {
		const tracker = (await pay()).searchParams.get("tracker")!;
		expect((await tell(event(tracker, { customer_email: "someone@example.com" }))).body).toEqual({ result: "paid" });
	});
});

it("when the message is lost, asking Safepay marks it, but only once Safepay says it is paid in full", async () => {
	const check = async (as = c.t.ownerA) => ((await (await post(`/billing/${MONTH}/check`, as)).json()) as { paid: boolean }).paid;
	expect(await check()).toBe(false); // no payment was started
	await pay();
	expect(await check()).toBe(false);
	fake.state = "TRACKER_ENDED";
	fake.amount = 5;
	expect(await check()).toBe(false);
	fake.amount = 100_000;
	expect(await check()).toBe(true);
	expect(await check(c.t.ownerB)).toBe(false);
});
