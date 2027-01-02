// The review screen's server side, as a host would call it: the real MCP server for one signed-in
// person, with drafts in memory. Two made-up companies, made-up pages, no model, no key.
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { buildDayCheck, type RecordedExtraction } from "../../src/extraction.ts";
import { resolveMcpTenant } from "../../src/mcp/caller.ts";
import { memoryEventFeed } from "../../src/mcp/events.ts";
import type { LongWork } from "../../src/mcp/long-work.ts";
import { buildMcpServer } from "../../src/mcp/server.ts";
import { memoryDrafts, type OpenDrafts } from "../../src/screens/drafts.ts";
import { asAgent } from "../../src/tenant.ts";
import { BASE, type Person, type TwoCompanies } from "../tenant/support.ts";
import { fakePhoto } from "../support/fake-photo.ts";

export const DAY = "2026-12-05";

export const PAGE: RecordedExtraction = {
	lines: [
		{ line: 1, customer: "Customer 01", amount: "500", direction: "credit", confidence: "sure" },
		{ line: 2, customer: "Customer 02", amount: null, direction: "credit", confidence: "unsure" },
		{ line: 3, customer: "Customer 03", amount: "300", direction: "payment", confidence: "sure" },
		{ line: 4, customer: "Customer 03", amount: "300", direction: "payment", confidence: "sure" },
		{ line: 5, customer: "Customer 04", amount: "120", direction: "credit", confidence: "unsure", note: "the 1 may be a 7" },
	],
};

/** Everything the page above needs before it can go for approval. */
export const ANSWERS = {
	corrections: [
		{ line: 2, label: "Customer 02", amount: "450", direction: "credit" as const },
		{ line: 5, label: "Customer 04", amount: "120", direction: "credit" as const },
	],
	repeats: [{ lines: [3, 4] as [number, number], answer: "keep_both" as const }],
};

/** Puts a read page into one company's books, waiting for its owner, through the door. */
export async function seedPage(t: TwoCompanies, company: "A" | "B" = "A", extraction = PAGE, day = DAY): Promise<void> {
	const who = company === "A" ? { companyId: t.companyA, userId: t.ownerA.userId } : { companyId: t.companyB, userId: t.ownerB.userId };
	const agent = asAgent({ ...who, sessionId: "seed-page", principal: "human" });
	const photo = fakePhoto(`${company}-${day}`);
	const stored = await t.door.run(agent, "store_page_photo", { day, sha256: photo.sha256, contentType: photo.contentType, bytes: photo.base64 });
	if (stored.status !== "COMMITTED") throw new Error(`photo: ${stored.status}`);
	const saved = await t.door.run(agent, "save_day_check", { ...buildDayCheck(day, String(stored.result.photoRef), extraction) });
	if (saved.status !== "COMMITTED") throw new Error(`check: ${saved.status}`);
}

/** Long work that starts nothing: it only makes the server offer the tools the deployed one offers. */
const idleWork = (): LongWork => ({ start: async () => ({ created: false }), records: async () => [], feed: memoryEventFeed() });

/** Every tool a chat app gets from the deployed connector, long work included. For anything that measures tool choice. */
export const openFullClient = (t: TwoCompanies, who: Person) => openClient(t, who, memoryDrafts(), { work: idleWork(), stateSecret: `${crypto.randomUUID()}${crypto.randomUUID()}` });

export async function openClient(t: TwoCompanies, who: Person, drafts: OpenDrafts = memoryDrafts(), longWork: { work?: LongWork; stateSecret?: string } = {}) {
	const tenant = await resolveMcpTenant(t.auth, { sub: who.userId });
	const server = buildMcpServer(tenant, { door: t.door, usage: t.usage, now: () => t.clock.now, log: () => undefined, drafts, baseUrl: BASE, ...longWork });
	const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
	await server.connect(serverSide);
	const client = new Client({ name: "test-host", version: "1.0.0" });
	await client.connect(clientSide);
	return client;
}

type R = { structuredContent?: unknown; content?: unknown; _meta?: Record<string, unknown>; isError?: boolean };
export const data = (r: R) => r.structuredContent as Record<string, any>;
export const text = (r: R) => ((r.content as { text?: string }[]) ?? []).map((c) => c.text ?? "").join("\n");
export const passOf = (r: R) => r._meta?.["ledger-desk/pass"] as string | undefined;
