// Step 29: the workers' registry, the model policy, the public API and webhooks. Made-up companies.
import committed from "../../docs/openapi.json";
import { describe, expect, it } from "vitest";
import { API_TOOLS, openApi } from "../../src/api/openapi.ts";
import { hmacHex } from "../../src/crypto.ts";
import { pageReader, type liveExtractor } from "../../src/extraction.ts";
import { planContext } from "../../src/platform/context.ts";
import { LIMITS } from "../../src/platform/limits.ts";
import { MODELS, pageClasses, route, type ModelEntry } from "../../src/platform/models.ts";
import { routingReport } from "../../src/platform/routing-report.ts";
import { safeAddress } from "../../src/platform/webhooks.ts";
import { WORKERS } from "../../src/platform/workers.ts";
import { startClose } from "../../src/process/close-process.ts";
import { CaseFile, memoryCaseStore } from "../../src/ssor/case-file.ts";
import { TOOLS, getTool } from "../../src/tools/registry.ts";
import { makeMemo, runTool } from "../../src/tools/runner.ts";
import { fakePhoto } from "../support/fake-photo.ts";
import { MONTH } from "../tenant/support.ts";
import { controlPlane } from "./support.ts";

const MONTH_IN = { month: MONTH };

describe("workers", () => {
	it("every tool belongs to exactly one worker", () => {
		for (const t of TOOLS) expect(WORKERS.filter((w) => w.tools.includes(t.name)).map((w) => w.id), t.name).toHaveLength(1);
	});

	it.each(WORKERS.map((w) => [w.id, w] as const))("%s is refused every tool outside its contract, in code", async (id, worker) => {
		const { t, platform } = await controlPlane();
		for (const tool of TOOLS.filter((x) => !worker.tools.includes(x.name))) {
			await expect(platform.crew.forTool(t.companyA, tool.name, id)).rejects.toMatchObject({ code: "OUTSIDE_CONTRACT" });
		}
		const run = await runTool(getTool(TOOLS.find((x) => !worker.tools.includes(x.name) && x.action === "read")?.name ?? "submit_page_photo"), id === "books-answerer" ? { day: "2026-12-02", photo: fakePhoto("x") } : { month: MONTH, day: "2026-12-01", query: { kind: "month_totals" } }, { tenant: t.agentA, door: t.door, now: () => t.clock.now, memo: makeMemo(), extractor: { extract: async () => ({}) }, approvals: { send: async () => undefined }, crew: platform.crew, worker: id });
		expect(run).toMatchObject({ kind: "result", isError: true, output: { code: "OUTSIDE_CONTRACT" } });
	});

	it("a suspended worker takes no calls and starts no close, for its own shop only, until it is resumed", async () => {
		const { t, platform, call, newKey, withKey } = await controlPlane();
		const a = await newKey(t.ownerA, ["read"]);
		const b = await newKey(t.ownerB, ["read"]);
		const set = (id: string, status: string, as = t.ownerA) => call(`/workers/${id}`, { method: "POST", as, body: JSON.stringify({ status }) });
		expect((await set("books-answerer", "suspended", t.viewerA)).status).toBe(403);
		expect((await set("books-answerer", "suspended")).status).toBe(200);
		expect(await (await withKey(a.key, "get_month_summary", MONTH_IN)).json()).toMatchObject({ code: "WORKER_SUSPENDED" });
		expect((await withKey(b.key, "get_month_summary", MONTH_IN)).status).toBe(200);
		await set("books-answerer", "active");
		expect((await withKey(a.key, "get_month_summary", MONTH_IN)).status).toBe(200);

		await set("month-closer", "retired");
		expect((await set("month-closer", "active")).status).toBe(409);
		let started = 0;
		const deps = { workflow: { create: async () => void started++, get: async () => ({}) }, caseFile: new CaseFile(memoryCaseStore(), () => t.clock.now), now: () => t.clock.now, crew: platform.crew };
		await expect(startClose(deps, { companyId: t.companyA, month: MONTH, source: { kind: "system", system: "cron" } })).rejects.toMatchObject({ code: "WORKER_RETIRED" });
		expect(started).toBe(0);
		await startClose(deps, { companyId: t.companyB, month: MONTH, source: { kind: "system", system: "cron" } });
		expect(started).toBe(1);
	});
});

describe("models", () => {
	const entry = (id: string, classes: ModelEntry["classes"]): ModelEntry => ({ ...MODELS[0]!, id, classes });
	const PHOTO = { photoRef: "p", contentType: "image/jpeg", base64: "AAAA" };
	const live = (failing: string[], asked: string[]) =>
		(async (o: { modelId?: string }) => ({
			extract: async (_p: unknown, report?: (u: { model: string; tokensIn: number; tokensOut: number; costUsd: number }) => void) => {
				asked.push(o.modelId!);
				if (failing.includes(o.modelId!)) throw new Error("down");
				report?.({ model: o.modelId!, tokensIn: 1, tokensOut: 1, costUsd: 0 });
				return { lines: [] };
			},
		})) as unknown as typeof liveExtractor;

	it("today no model may read a real page: the free one is for made-up pages", async () => {
		expect(route("read_page", pageClasses(false))).toEqual([]);
		expect(route("read_page", pageClasses(true)).map((m) => m.id)).toEqual(["google/gemma-4-31b-it:free"]);
		const asked: string[] = [];
		await expect(pageReader({ apiKey: "k", madeUp: false }, live([], asked)).extract(PHOTO)).rejects.toThrow(/no model is allowed/);
		expect(asked).toEqual([]);
	});

	it("AI Gateway: made-up pages only, never without its token, and it keeps no page", async () => {
		const made: Record<string, unknown>[] = [];
		const spy = (async (o: Record<string, unknown>) => (made.push(o), { extract: async () => ({ lines: [] }) })) as unknown as typeof liveExtractor;
		const everything = [entry("any", ["public", "personal", "customer-financial"])];
		const gateway = { url: "https://gateway.example/openrouter", token: "t" };
		await pageReader({ apiKey: "k", madeUp: true, gateway }, spy, everything).extract(PHOTO);
		expect(made).toEqual([expect.objectContaining({ baseUrl: gateway.url, headers: { "cf-aig-authorization": "Bearer t", "cf-aig-collect-log-payload": "false", "cf-aig-skip-cache": "true" } })]);
		await expect(pageReader({ apiKey: "k", madeUp: false, gateway }, spy, everything).extract(PHOTO)).rejects.toThrow(/made-up pages only/);
		await expect(pageReader({ apiKey: "k", madeUp: true, gateway: { ...gateway, token: "" } }, spy, everything).extract(PHOTO)).rejects.toThrow(/no token/);
		expect(made).toHaveLength(1);
		await pageReader({ apiKey: "k", madeUp: false, gateway: { url: "", token: "" } }, spy, everything).extract(PHOTO);
		expect(made[1]).not.toHaveProperty("baseUrl");
	});

	it("a fallback stays inside the policy, and is reported", async () => {
		const models = [entry("first", ["personal", "customer-financial"]), entry("cheap", ["public"]), entry("half", ["personal"]), entry("second", ["personal", "customer-financial", "public"])];
		const asked: string[] = [];
		const used: unknown[] = [];
		await pageReader({ apiKey: "k", madeUp: false }, live(["first"], asked), models).extract(PHOTO, (u) => used.push(u));
		expect(asked).toEqual(["first", "second"]);
		expect(used).toEqual([expect.objectContaining({ model: "second", fallbackFrom: "first", dataClass: "personal+customer-financial" })]);
	});

	it("each call is charged to one worker and one shop, and the report adds them up", async () => {
		const reader = pageReader({ apiKey: "k", madeUp: true }, live([], []));
		const { t, newKey, withKey } = await controlPlane(reader);
		const { key } = await newKey(t.ownerA, ["propose"]);
		expect((await withKey(key, "submit_page_photo", { day: "2026-12-02", photo: fakePhoto("one") })).status).toBe(200);
		expect(await t.usage.list(t.companyA)).toContainEqual(expect.objectContaining({ kind: "page_read", worker: "page-reader", dataClass: "public" }));
		expect((await t.usage.list(t.companyB)).filter((r) => r.kind === "page_read")).toEqual([]);
		expect(routingReport(await t.usage.all(), "2026-12-14").lines).toEqual([expect.objectContaining({ worker: "page-reader", calls: 1, failed: 0 })]);
	});

	it("context: the required parts stay, others are dropped whole, another shop's part stops the work", () => {
		const part = (name: string, companyId: string | null, length: number, required = false) => ({ name, companyId, required, text: "x".repeat(length) });
		const plan = planContext("a", [part("rules", null, 100, true), part("case", "a", 100), part("memory", "a", 500)], 100);
		expect(plan.dropped).toEqual(["memory"]);
		expect(plan.tokens).toBeLessThanOrEqual(100);
		expect(() => planContext("a", [part("memory", "b", 5)], 100)).toThrow(/another shop/);
		expect(() => planContext("a", [part("rules", null, 500, true)], 100)).toThrow(/over the budget/);
	});
});

describe("the public API", () => {
	it("Tenant isolation: a key reads its own shop, whatever the request says", async () => {
		const { t, newKey, withKey, call } = await controlPlane();
		const { key, id } = await newKey(t.ownerA, ["read"]);
		const own = await withKey(key, "ask_books", { month: MONTH, query: { kind: "month_totals" }, companyId: t.companyB });
		const text = await own.text();
		expect(own.status).toBe(200);
		expect(text).toContain('"500"');
		// B can't see, or revoke, A's key.
		expect(await (await call("/keys", { as: t.ownerB })).json()).toEqual({ keys: [] });
		expect((await call(`/keys/${id}`, { method: "DELETE", as: t.ownerB })).status).toBe(404);
		expect((await withKey(key, "get_month_summary", MONTH_IN)).status).toBe(200);
	});

	it("a key is shown once, kept as a hash, held to its scopes, and dead when revoked or when its owner leaves", async () => {
		const { t, sql, newKey, withKey, call } = await controlPlane();
		expect((await call("/keys", { method: "POST", as: t.viewerA, body: JSON.stringify({ name: "x", scopes: ["read"] }) })).status).toBe(403);
		expect((await call("/keys", { method: "POST", as: t.ownerA, body: JSON.stringify({ name: "x", scopes: ["approve"] }) })).status).toBe(400);
		const { key, id } = await newKey(t.ownerA, ["read"]);
		expect(JSON.stringify((await sql.query("select * from api_keys")).rows)).not.toContain(key);
		expect(await (await call("/keys", { as: t.ownerA })).text()).not.toContain(key);
		expect((await withKey(key, "mark_no_udhaar", { day: "2026-12-05" })).status).toBe(403);
		expect((await withKey(key, "close_month", MONTH_IN)).status).toBe(404);
		expect((await withKey(`${key.slice(0, -1)}${key.endsWith("0") ? "1" : "0"}`, "get_month_summary", MONTH_IN)).status).toBe(401);
		await call(`/keys/${id}`, { method: "DELETE", as: t.ownerA });
		expect((await withKey(key, "get_month_summary", MONTH_IN)).status).toBe(401);

		const second = await newKey(t.ownerA, ["read"]);
		await t.adapter.admin.removeMembership(t.companyA, t.ownerA.userId);
		expect((await withKey(second.key, "get_month_summary", MONTH_IN)).status).toBe(403);
	});

	it("something that needs a person gives an address to approve at, and never the signed link", async () => {
		const { t, newKey, withKey } = await controlPlane();
		const { key } = await newKey(t.ownerA, ["propose"]);
		const res = await withKey(key, "mark_no_udhaar", { day: "2026-12-05" });
		const text = await res.text();
		expect(res.status).toBe(202);
		expect(text).toMatch(/\/approve\?p=/);
		expect(text).not.toMatch(/"link"/);
	});

	it("stops one key after its limit, not the shop's other key", async () => {
		const { t, platform, newKey, withKey } = await controlPlane();
		const one = await newKey(t.ownerA, ["read"]);
		const two = await newKey(t.ownerA, ["read"]);
		for (let i = 0; i < LIMITS.calls.max; i++) await platform.limits.take(t.companyA, `key:${one.id}`, LIMITS.calls, t.clock.now);
		expect((await withKey(one.key, "get_month_summary", MONTH_IN)).status).toBe(429);
		expect((await withKey(two.key, "get_month_summary", MONTH_IN)).status).toBe(200);
		t.clock.now += LIMITS.calls.windowMs;
		expect((await withKey(one.key, "get_month_summary", MONTH_IN)).status).toBe(200);
	});

	it("the committed openapi.json is what the tools say", () => {
		const file = committed as { paths: Record<string, unknown> };
		expect(file).toEqual(JSON.parse(JSON.stringify(openApi())));
		expect(Object.keys(file.paths)).toHaveLength(API_TOOLS.length);
	});
});

describe("webhooks", () => {
	it.each(["http://shop.example.com/x", "https://localhost/x", "https://127.0.0.1/x", "https://[::1]/x", "https://2130706433/x", "https://user:pw@shop.example.com/", "https://shop.example.com:8443/", "https://db.internal/", "https://metadata/"])("refuses %s", (url) => expect(safeAddress(url)).toBe(false));

	it("signs each message, sends it again under the same event ID, and leaves the other shop out", async () => {
		const { t, platform, call } = await controlPlane();
		const add = async (as: typeof t.ownerA, url: string) => (await (await call("/webhooks", { method: "POST", as, body: JSON.stringify({ url }) })).json()) as { id: string; secret: string };
		const a = await add(t.ownerA, "https://a.example.com/hook");
		const b = await add(t.ownerB, "https://b.example.com/hook");
		expect(a.secret).not.toBe(b.secret);
		const event = { id: "event-1", type: "close.ready" as const, at: t.clock.now, data: { month: MONTH } };
		await platform.webhooks.enqueue(t.companyA, event);
		await platform.webhooks.enqueue(t.companyA, event);

		const acted = new Set<string>();
		const seen: string[] = [];
		let answers = [500, 200];
		const receiver = (async (url: string, init: RequestInit) => {
			seen.push(url);
			const headers = new Headers(init.headers);
			const [, at, mac] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(headers.get("ledger-signature")!)!;
			expect(mac).toBe(await hmacHex(a.secret, `${at}.${String(init.body)}`));
			acted.add(headers.get("ledger-event-id")!);
			return new Response(null, { status: answers.shift()! });
		}) as unknown as typeof fetch;
		expect(await platform.webhooks.deliverDue(t.clock.now, receiver)).toBe(0);
		expect(await platform.webhooks.deliverDue(t.clock.now + 1000, receiver)).toBe(0); // not due yet
		expect(await platform.webhooks.deliverDue(t.clock.now + 60_000, receiver)).toBe(1);
		expect(await platform.webhooks.deliverDue(t.clock.now + 1e9, receiver)).toBe(0);
		expect(seen).toEqual(["https://a.example.com/hook", "https://a.example.com/hook"]);
		expect([...acted]).toEqual(["event-1"]);
	});

	it("gives up after six tries", async () => {
		const { t, platform } = await controlPlane();
		await platform.webhooks.add(t.companyA, t.ownerA.userId, "https://a.example.com/hook", 1);
		await platform.webhooks.enqueue(t.companyA, { id: "e", type: "close.ready", at: 1, data: { month: MONTH } });
		let n = 0;
		for (let i = 1; i < 12; i++) await platform.webhooks.deliverDue(i * 1e9, (async () => (n++, new Response(null, { status: 302 }))) as unknown as typeof fetch);
		expect(n).toBe(6);
	});
});
