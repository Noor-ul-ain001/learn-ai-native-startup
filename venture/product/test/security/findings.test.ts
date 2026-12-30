// Step 24: one test for each finding of docs security-review.md that was fixed. Written before the
// fixes. Made-up numbers (reserved test range), shops and photos only.
import { describe, expect, it } from "vitest";
import { handleWhatsApp, memoryPhoneLinks, type WhatsAppDeps } from "../../src/channels/whatsapp.ts";
import { createNeonPhoneLinks } from "../../src/channels/phone-links-neon.ts";
import { hmacHex } from "../../src/crypto.ts";
import { makeApp, fakePhoto, page, pgliteClient } from "../support/app.ts";
import { DAY_1 } from "../support/fixtures.ts";
import { BASE, twoCompanies } from "../tenant/support.ts";

const phone = (n: number) => `9230000000${String(n).padStart(2, "0")}`;

async function channel(over: Partial<WhatsAppDeps> = {}) {
	const secret = `app-${crypto.randomUUID()}`;
	const seen = new Set<string>();
	const handed: string[] = [];
	const deps: WhatsAppDeps = {
		appSecret: secret,
		verifyToken: "v",
		phoneKey: "k".repeat(32),
		links: memoryPhoneLinks(),
		inbox: { claim: async (id) => (seen.has(id) ? false : (seen.add(id), true)), release: async (id) => void seen.delete(id) },
		membership: async () => "shop_owner",
		fetchMedia: async () => ({ contentType: "image/jpeg", base64: btoa("x") }),
		handoff: async (_m, message) => (handed.push(message.text), "ok"),
		send: async () => undefined,
		inviteUrl: `${BASE}/sign-up`,
		now: () => 1_000_000,
		...over,
	};
	const say = async (from: string, body: string, id = crypto.randomUUID()) => {
		const raw = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from, id, type: "text", text: { body } }] } }] }] });
		return handleWhatsApp(new Request(`${BASE}/channels/whatsapp`, { method: "POST", headers: { "x-hub-signature-256": `sha256=${await hmacHex(secret, raw)}` }, body: raw }), deps);
	};
	return { deps, say, handed };
}

describe("S1: password guessing", () => {
	it("stops repeated sign-in attempts from one address, whatever the runtime calls itself", async () => {
		const t = await twoCompanies();
		const attempt = (ip: string) =>
			t.auth.handler(
				new Request(`${BASE}/api/auth/sign-in/email`, {
					method: "POST",
					headers: { "content-type": "application/json", origin: BASE, "cf-connecting-ip": ip, "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 200)}` },
					body: JSON.stringify({ email: t.ownerA.email, password: `wrong-${crypto.randomUUID()}` }),
				}),
			);
		const statuses: number[] = [];
		for (let i = 0; i < 6; i++) statuses.push((await attempt("203.0.113.7")).status);
		expect(statuses.at(-1)).toBe(429);
		// Counted by Cloudflare's own header, so one attacker doesn't lock out everybody.
		expect((await attempt("203.0.113.8")).status).toBe(401);
	});
});

describe("S2: guessing a phone link code", () => {
	it("a number that keeps guessing is stopped, even when it then guesses right", async () => {
		const { deps, say } = await channel();
		const code = await deps.links.issueCode("company-a", "user-a", deps.now());
		const wrong = (i: number) => String((Number(code) + i + 1) % 1_000_000).padStart(6, "0");
		for (let i = 0; i < 5; i++) await say(phone(9), `LINK ${wrong(i)}`);
		await say(phone(9), `LINK ${code}`);
		expect(await deps.links.lookup(await hmacHex(deps.phoneKey, phone(9)))).toBeNull();
		// The owner's own phone, which never guessed, still links.
		await say(phone(1), `LINK ${code}`);
		expect(await deps.links.lookup(await hmacHex(deps.phoneKey, phone(1)))).toEqual({ companyId: "company-a", userId: "user-a" });
	});

	it("counts the same way in the database, and forgives after an hour", async () => {
		const links = createNeonPhoneLinks(await pgliteClient());
		await links.migrate();
		for (let i = 0; i < 5; i++) expect(await links.mayTry("hash-1", 1_000)).toBe(true);
		expect(await links.mayTry("hash-1", 1_000)).toBe(false);
		expect(await links.mayTry("hash-2", 1_000)).toBe(true);
		expect(await links.mayTry("hash-1", 1_000 + 61 * 60_000)).toBe(true);
	}, 60_000);

	it("S8: a code that collides with another member's live code is retried, not given to the wrong member", async () => {
		const sql = await pgliteClient();
		const first = createNeonPhoneLinks(sql, () => "111111");
		await first.migrate();
		const codeA = await first.issueCode("company-a", "user-a", 1_000);
		expect(codeA).toBe("111111");
		const queue = ["111111", "222222"];
		const second = createNeonPhoneLinks(sql, () => queue.shift()!);
		const codeB = await second.issueCode("company-b", "user-b", 2_000);
		expect(codeB).toBe("222222");
		// The colliding first try did not take over company-a's code; company-b's retry points to company-b.
		expect(await second.consume(codeB, "phone-b", 2_100)).toEqual({ companyId: "company-b", userId: "user-b" });
		expect(await second.consume(codeA, "phone-x", 2_100)).toEqual({ companyId: "company-a", userId: "user-a" });
	}, 60_000);
});

describe("S4: a message lost when handling fails", () => {
	it("is handled when Meta sends it again", async () => {
		let fail = true;
		const handed: string[] = [];
		const linked = await channel({
			links: { ...memoryPhoneLinks(), lookup: async () => ({ companyId: "company-a", userId: "user-a" }) },
			handoff: async (_m, message) => {
				if (fail) throw new Error("the worker is down");
				handed.push(message.text);
				return "ok";
			},
		});
		await linked.say(phone(1), "page tonight?", "wamid.1").catch(() => undefined);
		fail = false;
		await linked.say(phone(1), "page tonight?", "wamid.1");
		await linked.say(phone(1), "page tonight?", "wamid.1");
		expect(handed).toEqual(["page tonight?"]);
	});
});

describe("S6: a photo that isn't what it says", () => {
	it("is refused when its bytes don't match its hash, or it is too large", async () => {
		const app = await makeApp();
		const real = fakePhoto("s6");
		const wrong = await app.tool("submit_page_photo", { day: DAY_1, photo: { ...real, sha256: "0".repeat(64) } }, undefined, page());
		expect(wrong).toMatchObject({ isError: true, output: { code: "PHOTO_MISMATCH" } });
		const huge = await app.tool("submit_page_photo", { day: DAY_1, photo: { ...real, base64: "A".repeat(8_000_004) } }, undefined, page());
		expect(huge).toMatchObject({ isError: true, output: { code: "INVALID_INPUT" } });
		expect(app.adapter.admin.calls("store_page_photo")).toBe(0);
	});
});
