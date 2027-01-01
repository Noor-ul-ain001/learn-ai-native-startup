// Step 20 in the Workers runtime: Better Auth runs inside the Worker (in memory here, Neon when
// deployed), a member signs up, creates a company and reaches /api/v1 only with their session; the
// WhatsApp webhook refuses an unsigned call. Made-up example.com addresses, passwords made at run time.
import { createExecutionContext, createMessageBatch, env, getQueueResult, SELF } from "cloudflare:test";
import worker from "../../src/index.ts";
import { describe, expect, it } from "vitest";
import { objectDrafts, type ReviewDrafts } from "../../src/screens/drafts-object.ts";

const BASE = "https://ledger.test";
const cookieOf = (res: Response) => (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");

describe("the customer door in the Worker", () => {
	it("signs up, creates a company and reads the month only with the session", async () => {
		const email = `owner-${crypto.randomUUID().slice(0, 8)}@example.com`;
		const signUp = await SELF.fetch(`${BASE}/api/auth/sign-up/email`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ email, name: "Owner", password: `pw-${crypto.randomUUID()}` }) });
		expect(signUp.status).toBe(200);
		const cookie = cookieOf(signUp);
		const org = await SELF.fetch(`${BASE}/api/auth/organization/create`, { method: "POST", headers: { "content-type": "application/json", cookie, origin: BASE }, body: JSON.stringify({ name: "Shop W", slug: `shop-w-${crypto.randomUUID().slice(0, 8)}` }) });
		expect(org.status).toBe(200);
		const me = await SELF.fetch(`${BASE}/api/v1/me`, { headers: { cookie } });
		expect(me.status).toBe(200);
		expect(await me.json()).toMatchObject({ role: "shop_owner" });
		expect((await SELF.fetch(`${BASE}/api/v1/months/2026-12`, { headers: { cookie } })).status).toBe(200);
		expect((await SELF.fetch(`${BASE}/api/v1/months/2026-12`)).status).toBe(401);
	}, 30_000); // the first request loads Better Auth

	it("takes a queued WhatsApp page to its own reader, and drops it once the person is answered", async () => {
		const job = { message: { from: "923000000077", id: "wamid.queued-1", type: "image", image: { id: "media-1" } }, at: Date.now(), origin: BASE };
		const batch = createMessageBatch("ledger-desk-dev-pages-to-read", [{ id: "q1", timestamp: new Date(), attempts: 1, body: job }]);
		const ctx = createExecutionContext();
		await worker.queue(batch as never, env);
		const done = await getQueueResult(batch, ctx);
		expect(done.explicitAcks).toEqual(["q1"]); // an unlinked number: invited, nothing read, no retry
		expect(done.retryMessages).toEqual([]);
	}, 30_000);

	it("refuses an unsigned WhatsApp webhook call", async () => {
		const res = await SELF.fetch(`${BASE}/channels/whatsapp`, { method: "POST", body: JSON.stringify({ entry: [] }) });
		expect(res.status).toBe(401);
	});

	it("step 21: serves the sign-in pages and the discovery documents, and refuses /mcp without a token", async () => {
		const signIn = await SELF.fetch(`${BASE}/sign-in`);
		expect(signIn.status).toBe(200);
		expect(signIn.headers.get("content-security-policy")).toMatch(/frame-ancestors 'none'/);
		expect((await SELF.fetch(`${BASE}/consent`)).status).toBe(200);
		const meta = await SELF.fetch(`${BASE}/.well-known/oauth-protected-resource/mcp`);
		expect(meta.status).toBe(200);
		expect(((await meta.json()) as { resource: string }).resource).toBe(`${BASE}/mcp`);
		const server = await SELF.fetch(`${BASE}/.well-known/oauth-authorization-server/api/auth`);
		expect(server.status).toBe(200);
		const mcp = await SELF.fetch(`${BASE}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) });
		expect(mcp.status).toBe(401);
		expect(mcp.headers.get("www-authenticate") ?? "").toMatch(/resource_metadata/);
	});

	it("step 24: a broken body is a plain 400, never an internal error", async () => {
		for (const body of ["{not json", "null", "[]"]) {
			const res = await SELF.fetch(`${BASE}/approvals`, { method: "POST", body });
			expect([400, 403]).toContain(res.status);
		}
	});

	it("step 24 S5: an internal error shows the caller nothing internal", async () => {
		const stub = (env as unknown as Env).LedgerWorker.getByName("s5-internal-error");
		const res = await stub.fetch("https://worker.test/test/start", { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
		expect(res.status).toBe(500);
		const body = await res.text();
		expect(JSON.parse(body)).toEqual({ error: "something went wrong; try again" });
		expect(body).not.toMatch(/SyntaxError|Unexpected|JSON/i);
	}, 60_000);

	it("step 24 S7: the old close and conversation routes are closed when test hooks are off", async () => {
		const worker = (await import("../../src/index.ts")).default;
		const off = { ...env, TEST_HOOKS: "" } as unknown as Env;
		for (const [path, method] of [["/close/2026-12", "POST"], ["/conversations/abc/state", "GET"], ["/conversations/abc/test/start", "POST"]] as const) {
			const res = await worker.fetch(new Request(`${BASE}${path}`, { method, headers: { authorization: "Bearer an-old-kind-of-token" } }), off);
			expect(res.status, path).toBe(404);
		}
	}, 30_000);

	it("step 22: serves the approval page, refuses a made-up link, and keeps each person's drafts apart", async () => {
		const page = await SELF.fetch(`${BASE}/approve?p=abc`);
		expect(page.status).toBe(200);
		expect(page.headers.get("content-security-policy")).toMatch(/default-src 'none'/);
		expect((await SELF.fetch(`${BASE}/approvals/view`, { method: "POST", body: JSON.stringify({ link: "made.up.link" }) })).status).toBe(403);

		const open = objectDrafts((env as unknown as Env).ReviewDrafts as unknown as DurableObjectNamespace<ReviewDrafts>);
		const draft = { corrections: [{ line: 2, label: "Customer 02", amount: "450", direction: "credit" as const }], repeats: [], savedAt: 1 };
		const mine = open({ companyId: "shop-a", userId: "owner-a" });
		await mine.put("2026-12-05", draft);
		expect(await open({ companyId: "shop-a", userId: "owner-a" }).get("2026-12-05")).toEqual(draft);
		expect(await open({ companyId: "shop-a", userId: "owner-b" }).get("2026-12-05")).toBeNull();
		expect(await open({ companyId: "shop-b", userId: "owner-a" }).get("2026-12-05")).toBeNull();
		await mine.remove("2026-12-05");
		expect(await mine.get("2026-12-05")).toBeNull();
	});
});
