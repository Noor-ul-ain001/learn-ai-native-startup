// Step 20 in the Workers runtime: Better Auth runs inside the Worker (in memory here, Neon when
// deployed), a member signs up, creates a company and reaches /api/v1 only with their session; the
// WhatsApp webhook refuses an unsigned call. Made-up example.com addresses, passwords made at run time.
import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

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

	it("refuses an unsigned WhatsApp webhook call", async () => {
		const res = await SELF.fetch(`${BASE}/channels/whatsapp`, { method: "POST", body: JSON.stringify({ entry: [] }) });
		expect(res.status).toBe(401);
	});
});
