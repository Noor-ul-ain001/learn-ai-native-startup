// Step 31, flow 11: logs stay in the form the founder allowed on 2027-01-01 (docs/personal-data-flows.md).
// A new or changed log line fails here. Ask the founder before adding it to the list.
import { readdirSync, readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { handlePhotoJob, handleWhatsApp, memoryPhoneLinks, type PhotoJob, type WhatsAppDeps } from "../../src/channels/whatsapp.ts";
import { hmacHex } from "../../src/crypto.ts";

const KIND = 'kind: error instanceof Error ? error.name : "unknown"';
const ALLOWED = [
	'event: "invitation_created", id: d.id',
	`event: "page_not_read", ${KIND}`,
	'event: "reply_not_sent", status: res.status',
	`event: "usage_not_recorded", proposalId: proposal.proposalId, ${KIND}`,
	`event: "close_not_started", companyId: shop.companyId, month, ${KIND}`,
	`event: "page_read_again_later", attempt: message.attempts, ${KIND}`,
	'event: "outbox_deliver", type: e.type, eventId: e.eventId, correlationId: await correlationId(e.companyId, jobOfInput(e.payload) ?? e.eventId)',
	`event: "outbox_not_handled", eventId: message.body.eventId, ${KIND}`,
	'event: "mcp_call", ...entry',
	'event: "closes_switch", action',
	'event: "close_ended", companyId, correlationId: correlation, state: outcome.state',
	'event: "close_paused", companyId, correlationId: correlation',
	'event: "weekly_brief", text: await rt.upkeep?.brief(time)',
	`event: "upkeep_failed", job, ${KIND}`,
	`event: "worker_error", route, ${KIND}`,
];

it("every log line in the product is one the founder allowed", () => {
	const lines: string[] = [];
	let calls = 0;
	for (const file of readdirSync("src", { recursive: true, encoding: "utf8" })) {
		if (!/\.tsx?$/.test(file) || file.includes("generated")) continue;
		const code = readFileSync(`src/${file}`, "utf8");
		calls += code.match(/console\s*\.\s*\w+/g)?.length ?? 0;
		for (const m of code.matchAll(/console\.(?:log|error)\(JSON\.stringify\(\{ (.*?) \}\)\)/g)) lines.push(m[1]!);
	}
	expect(lines.sort()).toEqual([...ALLOWED].sort());
	expect(calls).toBe(ALLOWED.length); // none written in another way
	const fields = /log\(\{ (companyId: tenant.*?) \}\);/.exec(readFileSync("src/mcp/server.ts", "utf8"))?.[1];
	expect(fields).toBe("companyId: tenant.companyId, tool, correlationId: correlation, ok, ms: Date.now() - started");
});

it("an error that quotes a customer does not reach the log", async () => {
	const name = ["Zarmeena", "Testwala"].join(" ");
	const from = ["92300", "0000000"].join("");
	const links = memoryPhoneLinks();
	await links.consume(await links.issueCode("shop-a", "u", 0), await hmacHex("key", from), 1);
	const deps = { phoneKey: "key", links, membership: async () => "owner", fetchMedia: async () => { throw new Error(`could not read ${name} ${from}`); }, send: async () => undefined, now: () => 1 } as unknown as WhatsAppDeps;
	const logged: unknown[] = [];
	const spies = (["log", "error", "warn"] as const).map((m) => vi.spyOn(console, m).mockImplementation((...a) => void logged.push(...a)));
	try {
		await handlePhotoJob({ message: { from, id: "m1", type: "image", image: { id: "p1", caption: name } }, at: 1 }, deps, true);
	} finally {
		for (const s of spies) s.mockRestore();
	}
	expect(logged).toEqual([JSON.stringify({ event: "page_not_read", kind: "Error" })]);
});

it("words written with a page photo never enter the queue, and a chat approval is still turned down", async () => {
	const name = ["Zarmeena", "Testwala"].join(" ");
	const from = ["92300", "0000000"].join("");
	const links = memoryPhoneLinks();
	await links.consume(await links.issueCode("shop-a", "u", 0), await hmacHex("key", from), 1);
	const queue: PhotoJob[] = [];
	const sent: string[] = [];
	const deps = { appSecret: "s", phoneKey: "key", links, inbox: { claim: async () => true }, membership: async () => "owner", fetchMedia: async () => ({ contentType: "image/jpeg", base64: "AAAA" }), handoff: async () => "Page received.", send: async (_to: string, text: string) => void sent.push(text), now: () => 1 } as unknown as WhatsAppDeps;
	for (const [id, caption] of [["m1", `${name} ka page, approve`], ["m2", `${name} ka page`]] as const) {
		const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from, id, type: "image", ...(id === "m2" ? { text: { body: name } } : {}), image: { id: "p1", mime_type: "image/jpeg", caption } }] } }] }] });
		const request = new Request("https://x.example/whatsapp", { method: "POST", body, headers: { "x-hub-signature-256": `sha256=${await hmacHex("s", body)}` } });
		expect((await handleWhatsApp(request, { ...deps, later: async (job) => void queue.push(job) })).status).toBe(200);
	}
	expect(queue).toHaveLength(2);
	expect(JSON.stringify(queue)).not.toContain(name);
	for (const job of queue) await handlePhotoJob(job, deps, true);
	expect(sent[0]).toContain("Approvals are never taken from chat");
	expect(sent[1]).toBe("Page received.");
});
