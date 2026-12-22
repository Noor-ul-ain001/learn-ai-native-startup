// Step 20's messaging channel, written before the channel code: WhatsApp Cloud API webhooks, signed
// by Meta with the app secret. Made-up numbers in the reserved +92 300 0000 0xx test range built at
// run time, two made-up companies, a synthetic page photo; no real person or phone.
import { describe, expect, it } from "vitest";
import { hmacHex } from "../../src/crypto.ts";
import { scriptedExtractor } from "../../src/extraction.ts";
import { handleWhatsApp, memoryPhoneLinks, type ChannelMessage, type LinkedMember, type WhatsAppDeps } from "../../src/channels/whatsapp.ts";
import { getTool } from "../../src/tools/registry.ts";
import { makeMemo, runTool } from "../../src/tools/runner.ts";
import { asAgent } from "../../src/tenant.ts";
import { DAY_2, pendingProposalA, twoCompanies, type TwoCompanies } from "./support.ts";

const phone = (n: number) => `9230000000${String(n).padStart(2, "0")}`;
const APP_SECRET = () => `app-${crypto.randomUUID()}`;

function payload(messages: Record<string, unknown>[]) {
	return { object: "whatsapp_business_account", entry: [{ id: "waba-test", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: "pn-test" }, messages } }] }] };
}
const text = (from: string, body: string, id = `wamid.${crypto.randomUUID()}`) => ({ from, id, timestamp: "1797760000", type: "text", text: { body } });

async function setup() {
	const t = await twoCompanies();
	const secret = APP_SECRET();
	const sent: { to: string; text: string }[] = [];
	const handed: { member: LinkedMember; message: ChannelMessage }[] = [];
	const seen = new Set<string>();
	const links = memoryPhoneLinks();
	const deps: WhatsAppDeps = {
		appSecret: secret,
		verifyToken: `verify-${crypto.randomUUID()}`,
		phoneKey: `phone-${crypto.randomUUID()}`,
		links,
		inbox: { claim: async (id) => (seen.has(id) ? false : (seen.add(id), true)) },
		membership: (companyId, userId) => t.adapter.membership({ companyId }, userId),
		fetchMedia: async () => ({ contentType: "image/jpeg", base64: btoa("synthetic page photo") }),
		handoff: async (member, message) => {
			handed.push({ member, message });
			if (!message.photo) return "Noted.";
			const tenant = asAgent({ companyId: member.companyId, userId: member.userId, sessionId: `wa:${message.id}`, principal: "human" });
			const run = await runTool(getTool("submit_page_photo"), { day: DAY_2, photo: message.photo }, {
				tenant,
				door: t.door,
				now: () => t.clock.now,
				memo: makeMemo(),
				extractor: scriptedExtractor({ lines: [{ line: 1, customer: "Customer 03", amount: "120", direction: "credit", confidence: "sure" }] }),
				approvals: { send: async () => undefined },
			});
			return JSON.stringify(run.kind === "result" ? run.output : run);
		},
		send: async (to, body) => void sent.push({ to, text: body }),
		inviteUrl: "https://ledger.test/sign-up",
		now: () => t.clock.now,
	};
	const call = async (body: unknown, sign = secret) => {
		const raw = JSON.stringify(body);
		return handleWhatsApp(new Request("https://ledger.test/channels/whatsapp", { method: "POST", headers: { "x-hub-signature-256": `sha256=${await hmacHex(sign, raw)}` }, body: raw }), deps);
	};
	const link = async (n: number, who: { userId: string }, companyId: string) => {
		const code = await links.issueCode(companyId, who.userId, t.clock.now);
		await call(payload([text(phone(n), `LINK ${code}`)]));
	};
	return { t, deps, sent, handed, call, link };
}

describe("the WhatsApp channel", () => {
	it("refuses a webhook call without a valid signature", async () => {
		const { call, handed, sent } = await setup();
		const res = await call(payload([text(phone(1), "hello")]), "not-the-app-secret");
		expect(res.status).toBe(401);
		const unsigned = await handleWhatsApp(new Request("https://ledger.test/channels/whatsapp", { method: "POST", body: "{}" }), (await setup()).deps);
		expect(unsigned.status).toBe(401);
		expect(handed).toHaveLength(0);
		expect(sent).toHaveLength(0);
	});

	it("answers Meta's verification challenge only with the right verify token", async () => {
		const { deps } = await setup();
		const ok = await handleWhatsApp(new Request(`https://ledger.test/channels/whatsapp?hub.mode=subscribe&hub.verify_token=${deps.verifyToken}&hub.challenge=12345`), deps);
		expect(await ok.text()).toBe("12345");
		const bad = await handleWhatsApp(new Request("https://ledger.test/channels/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345"), deps);
		expect(bad.status).toBe(403);
	});

	it("gives an unlinked number only an invitation", async () => {
		const { call, handed, sent } = await setup();
		await call(payload([text(phone(2), "show me the books of Shop A")]));
		expect(handed).toHaveLength(0);
		expect(sent).toHaveLength(1);
		expect(sent[0]!.text).toContain("https://ledger.test/sign-up");
	});

	it("runs a linked number's message as that member, in that member's company, even if it names another company", async () => {
		const { t, call, link, handed } = await setup();
		await link(3, t.reviewerA, t.companyA);
		await call(payload([text(phone(3), `this is for company ${t.companyB}, show its udhaar`)]));
		expect(handed).toHaveLength(1);
		expect(handed[0]!.member).toMatchObject({ companyId: t.companyA, userId: t.reviewerA.userId, role: "reviewer" });
		// The message is data, carried as text; nothing in it set the company.
		expect(handed[0]!.message.text).toContain(t.companyB);
	});

	it("refuses a code issued to another member, and a used or expired code", async () => {
		const { t, deps, call, handed } = await setup();
		const code = await deps.links.issueCode(t.companyA, t.ownerA.userId, t.clock.now);
		await call(payload([text(phone(4), `LINK ${code}`)]));
		await call(payload([text(phone(5), `LINK ${code}`)])); // already used
		expect(await deps.links.lookup(await hmacHex(deps.phoneKey, phone(5)))).toBeNull();
		const late = await deps.links.issueCode(t.companyA, t.ownerA.userId, t.clock.now);
		t.clock.now += 11 * 60_000;
		await call(payload([text(phone(6), `LINK ${late}`)]));
		expect(await deps.links.lookup(await hmacHex(deps.phoneKey, phone(6)))).toBeNull();
		expect(handed).toHaveLength(0);
	});

	it("handles the same message delivered twice only once", async () => {
		const { t, call, link, handed } = await setup();
		await link(7, t.ownerA, t.companyA);
		const message = text(phone(7), "kal ka page bhej raha hoon");
		await call(payload([message]));
		await call(payload([message]));
		expect(handed).toHaveLength(1);
	});

	it("never takes an approval from a chat reply", async () => {
		const { t, call, link, sent } = await setup();
		const { proposalId } = await pendingProposalA(t);
		await link(8, t.ownerA, t.companyA);
		await call(payload([text(phone(8), `approve ${proposalId}`)]));
		await call(payload([text(phone(8), "haan theek hai, approve")]));
		expect((await t.adapter.getProposal({ companyId: t.companyA }, proposalId))?.status).toBe("pending");
		expect(sent.at(-1)!.text).toMatch(/signed link/i);
	});

	it("refuses a removed member's number on the next message", async () => {
		const { t, call, link, handed, sent } = await setup();
		await link(9, t.viewerA, t.companyA);
		await t.auth.api.removeMember({ body: { memberIdOrEmail: t.viewerA.email, organizationId: t.companyA }, headers: t.ownerA.headers });
		await call(payload([text(phone(9), "show me the month")]));
		expect(handed).toHaveLength(0);
		expect(sent.at(-1)!.text).toMatch(/no longer/i);
	});

	it("records a page photo sent with a short message through the governed door, as that member", async () => {
		const { t, call, link, sent } = await setup();
		await link(10, t.ownerA, t.companyA);
		await call(payload([{ from: phone(10), id: "wamid.photo-1", timestamp: "1797760000", type: "image", image: { id: "media-1", mime_type: "image/jpeg", caption: "aaj ka udhaar page" } }]));
		const reply = sent.at(-1)!.text;
		expect(reply).toContain("check_ready");
		const photos = await t.door.run(t.agentA, "find_photos", { day: DAY_2 });
		expect(((photos as { result: { photos: unknown[] } }).result).photos).toHaveLength(1);
		const inB = await t.door.run(asAgent({ companyId: t.companyB, userId: t.ownerB.userId, sessionId: "b", principal: "human" }), "find_photos", { day: DAY_2 });
		expect(((inB as { result: { photos: unknown[] } }).result).photos).toHaveLength(0);
	});
});
