// Steps 32, 33, 37 and 39 through the API, with two made-up shops: what each owner may see and set.
import { beforeAll, describe, expect, it } from "vitest";
import { closeJob } from "../../src/platform/usage.ts";
import { RETENTION, removeExpired } from "../../src/platform/retention.ts";
import type { PaymentProvider } from "../../src/platform/billing.ts";
import { controlPlane } from "./support.ts";

const MONTH = "2026-12";
const DAY = 86_400_000;
let c: Awaited<ReturnType<typeof controlPlane>>;
beforeAll(async () => {
	c = await controlPlane();
	for (const [shop, p] of [[c.t.companyA, c.t.ownerA], [c.t.companyA, c.t.viewerA], [c.t.companyB, c.t.ownerB]] as const) await c.sql.query("insert into memberships (company_id, user_id, role) values ($1,$2,$3) on conflict do nothing", [shop, p.userId, p === c.t.viewerA ? "viewer" : "shop_owner"]);
});
const read = async (path: string, as: typeof c.t.ownerA) => (await (await c.call(path, { as })).json()) as Record<string, never>;
const post = (path: string, as: typeof c.t.ownerA, body: unknown = {}) => c.call(path, { method: "POST", as, body: JSON.stringify(body) });

it("only the owner opens any of these", async () => {
	for (const path of ["/documents", "/audit", "/access-reviews", "/billing", "/skill", "/connect", "/lessons"]) {
		expect((await c.call(path, { as: c.t.ownerA })).status, path).toBe(200);
		expect((await c.call(path, { as: c.t.viewerA })).status, path).toBe(403);
		expect((await c.call(path, { as: c.t.reviewerA })).status, path).toBe(403);
		expect((await c.call(path)).status, path).toBe(401);
	}
});

describe("the activity log", () => {
	it("records who made a key, with no key in it, and another shop's owner doesn't see it", async () => {
		const made = await c.newKey(c.t.ownerA, ["read"]);
		const mine = await read("/audit", c.t.ownerA);
		expect(mine.activity).toContainEqual({ at: c.t.clock.now, by: c.t.ownerA.userId, what: "key_created", subject: made.id });
		expect(JSON.stringify(mine)).not.toContain(made.key);
		expect(JSON.stringify(await read("/audit", c.t.ownerB))).not.toContain(made.id);
	});
	it("nobody can change or remove a line, not even the app", async () => {
		await expect(c.db.in(c.t.companyA, (q) => q("update activity_log set what = 'x'"))).rejects.toThrow(/permission denied/);
		await expect(c.db.in(c.t.companyA, (q) => q("delete from activity_log"))).rejects.toThrow(/permission denied/);
	});
	it("hears sign-ins and role changes from the sign-in system, with who did it", async () => {
		c.signs.length = 0;
		await c.t.auth.api.signInEmail({ body: { email: c.t.viewerA.email, password: c.t.viewerA.password } });
		expect(c.signs).toEqual([{ companyId: null, by: c.t.viewerA.userId, what: "sign_in", subject: null }]);
		await c.t.auth.api.signInEmail({ body: { email: c.t.viewerA.email, password: "wrong-password" } }).catch(() => undefined);
		expect(c.signs).toHaveLength(1);
		const members = (await c.t.auth.api.listMembers({ query: { organizationId: c.t.companyA }, headers: c.t.ownerA.headers })).members;
		const viewer = members.find((m) => m.userId === c.t.viewerA.userId)!;
		for (const role of ["reviewer", "viewer"] as const) await c.t.auth.api.updateMemberRole({ body: { memberId: viewer.id, role, organizationId: c.t.companyA }, headers: c.t.ownerA.headers });
		expect(c.signs[1]).toEqual({ companyId: c.t.companyA, by: c.t.ownerA.userId, what: "role_changed", subject: c.t.viewerA.userId });
		await c.platform.activity.addForPerson({ at: 1, by: c.t.viewerA.userId, what: "sign_in", subject: null });
		expect((await c.platform.activity.list(c.t.companyA)).filter((r) => r.what === "sign_in")).toHaveLength(1);
		expect((await c.platform.activity.list(c.t.companyB)).filter((r) => r.what === "sign_in")).toEqual([]);
	});
});

it("the monthly access review lists this shop's people only, and is confirmed once", async () => {
	for (const shop of [c.t.companyA, c.t.companyB, c.t.companyA]) await c.platform.activity.startReview(shop, MONTH, 1);
	const [review] = (await read("/access-reviews", c.t.ownerA)).reviews as unknown as { roster: { userId: string }[] }[];
	expect(review!.roster.map((r) => r.userId).sort()).toEqual([c.t.ownerA.userId, c.t.viewerA.userId].sort());
	expect((await post(`/access-reviews/${MONTH}`, c.t.ownerA)).status).toBe(200);
	expect((await post(`/access-reviews/${MONTH}`, c.t.ownerA)).status).toBe(404);
});

it("the retention job removes what is older than its period, and nothing newer", async () => {
	const now = 1000 * DAY;
	const { days } = RETENTION.find((r) => r.what === "usage")!;
	for (const [key, at] of [["old", now - days * DAY - 1], ["new", now - days * DAY + 1]] as const) await c.db.in(c.t.companyA, (q) => q("insert into usage (company_id, job, correlation_id, kind, row_key, at) values ($1,'x','x','page_read',$2,$3)", [c.t.companyA, key, at]));
	expect(await removeExpired(c.db, now)).toMatchObject({ usage: 1 });
	const left = (await c.db.system((q) => q("select row_key from usage"))).rows.map((r) => r.row_key);
	expect(left).toContain("new");
	expect(left).not.toContain("old");
});

describe("paying", () => {
	it("charges a month once, only after its close was approved, the first one too", async () => {
		const { billing } = c.platform;
		const shop = c.t.companyA;
		expect(await billing.chargeClosedMonth(shop, "2027-01", 5)).toBe("not_accepted");
		await billing.setPlan(shop, "active", null, 1);
		for (const month of ["2027-01", "2027-02"]) await c.db.in(shop, (q) => q("insert into usage (company_id, job, correlation_id, kind, row_key, at, outcome) values ($1,$2,'x','close_ended',$2,9,'accepted')", [shop, closeJob(month)]));
		expect(await billing.chargeDue(10)).toBe(2);
		expect(await billing.chargeDue(11)).toBe(0);
		expect(await billing.chargeClosedMonth(shop, "2027-02", 12)).toBe("already");
		expect(await billing.invoice(shop)).toEqual({ lines: [{ month: "2027-01", amountPkr: "1000", credited: false }, { month: "2027-02", amountPkr: "1000", credited: false }], duePkr: "2000" });
		expect(await billing.invoice(c.t.companyB)).toEqual({ lines: [], duePkr: "0" });
	});

	it("14 days to pay from the charge; a disputed one never stops the work, and another shop's charge doesn't count", async () => {
		const { billing } = c.platform;
		const [a, b] = ["shop-that-owes", "shop-that-does-not"];
		for (const shop of [a, b]) await billing.setPlan(shop, "active", null, 1);
		for (const month of ["2027-01", "2027-02"]) await c.db.in(a, (q) => q("insert into usage (company_id, job, correlation_id, kind, row_key, at, outcome) values ($1,$2,'x','close_ended',$2,9,'accepted')", [a, closeJob(month)]));
		await billing.chargeDue(10);
		expect(await billing.mayStart(a, 10 + 14 * DAY - 1)).toBe(true);
		expect(await billing.mayStart(a, 10 + 14 * DAY)).toBe(false);
		expect(await billing.mayStart(b, 10 + 90 * DAY)).toBe(true);
		for (const month of ["2027-01", "2027-02"]) await billing.dispute(a, month, "u", "wrong", 11);
		expect(await billing.mayStart(a, 10 + 90 * DAY)).toBe(true);
		await billing.settleDispute(a, "2027-01", "upheld", 12);
		expect(await billing.mayStart(a, 10 + 90 * DAY)).toBe(true);
		await billing.settleDispute(a, "2027-02", "refused", 12);
		expect(await billing.mayStart(a, 10 + 90 * DAY)).toBe(false);
		await billing.setPlan(a, "stopped", null, 13);
		for (const month of ["2027-01", "2027-02"]) await c.sql.query("delete from charges where company_id = $1 and charge_key = $2", [a, closeJob(month)]);
	});

	it("a disputed charge isn't sent; a failed send is tried again with the same key", async () => {
		const keys: string[] = [];
		let works = false;
		const provider: PaymentProvider = { charge: async ({ key }) => { keys.push(key); if (!works) throw new Error("down"); return { ref: "r" }; } };
		expect((await post("/billing/2027-02/dispute", c.t.ownerB, { reason: "not mine" })).status).toBe(404);
		expect((await post("/billing/2027-02/dispute", c.t.ownerA, { reason: "two totals are wrong" })).status).toBe(201);
		await c.platform.billing.dispute(c.t.companyA, "2027-01", "u", "wrong", 19);
		await c.platform.billing.settleDispute(c.t.companyA, "2027-01", "upheld", 19); // comes off the bill, so never sent
		await c.platform.billing.sendCharges(provider, 20);
		expect(keys).toEqual([]);
		await c.platform.billing.settleDispute(c.t.companyA, "2027-02", "refused", 21);
		expect(await c.platform.billing.sendCharges(provider, 22)).toBe(0);
		works = true;
		expect(await c.platform.billing.sendCharges(provider, 23)).toBe(1);
		expect(await c.platform.billing.sendCharges(provider, 24)).toBe(0);
		expect(new Set(keys).size).toBe(1);
	});

	it("the app can't give itself a plan, change a charge or settle its own dispute", async () => {
		for (const attack of ["update subscriptions set paid_until = 9999999999999", "update charges set amount_pkr = 0", "update disputes set outcome = 'upheld'"]) await expect(c.db.in(c.t.companyA, (q) => q(attack))).rejects.toThrow(/permission denied/);
	});

	it("without a payment new work stops with a clear answer, and reading goes on", async () => {
		const unpaid = await controlPlane(undefined, { paidCheck: () => 100 * DAY });
		const { key } = await unpaid.newKey(unpaid.t.ownerA, ["read", "propose"]);
		const ask = () => unpaid.withKey(key, "mark_no_udhaar", { day: "2026-12-05" });
		const refused = await ask();
		expect(refused.status).toBe(409);
		expect(await refused.json()).toMatchObject({ code: "PAYMENT_NEEDED" });
		expect((await unpaid.withKey(key, "get_month_summary", { month: MONTH })).status).toBe(200);
		await unpaid.platform.billing.setPlan(unpaid.t.companyA, "active", 90 * DAY, 1); // ten days late, inside the grace
		expect((await ask()).status).not.toBe(409);
		await unpaid.platform.billing.setPlan(unpaid.t.companyA, "active", 80 * DAY, 1);
		expect((await ask()).status).toBe(409);
	});
});

describe("documents", () => {
	it("are the owner's own: another owner can't list or remove them", async () => {
		const added = (await (await post("/documents", c.t.ownerA, { name: "policy.md", text: "Call 0300-0000000 about credit" })).json()) as { documentId: string };
		expect((await read("/documents", c.t.ownerB)).documents).toEqual([]);
		expect((await c.call(`/documents/${added.documentId}`, { method: "DELETE", as: c.t.ownerB })).status).toBe(404);
		expect((await c.call(`/documents/${added.documentId}`, { method: "DELETE", as: c.t.ownerA })).status).toBe(200);
	});
});
