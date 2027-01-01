// Step 28, sprint 2 (D9, D14): written before the code. Made-up shops and pages only.
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { handlePhotoJob, handleWhatsApp, memoryPhoneLinks, type ChannelMessage, type PhotoJob, type WhatsAppDeps } from "../../src/channels/whatsapp.ts";
import { hmacHex } from "../../src/crypto.ts";
import { scriptedExtractor } from "../../src/extraction.ts";
import { migrateAll } from "../../src/platform/schema.ts";
import { getTool } from "../../src/tools/registry.ts";
import { makeMemo, runTool } from "../../src/tools/runner.ts";
import { asAgent } from "../../src/tenant.ts";
import { pooled } from "../../src/pooled.ts";
import { photoSha256 } from "../../src/evidence.ts";
import { DAY_2, twoCompanies } from "../tenant/support.ts";

const FROM = "923000000042";
const MEMBER = { companyId: "shop-a", userId: "owner-a" };

async function channel(over: Partial<WhatsAppDeps> = {}) {
	const secret = `app-${crypto.randomUUID()}`;
	const jobs: PhotoJob[] = [];
	const sent: string[] = [];
	const handed: ChannelMessage[] = [];
	const seen = new Set<string>();
	let downloads = 0;
	const clock = { now: Date.parse("2026-12-31T18:58:00Z") }; // 23:58 in Pakistan
	const deps: WhatsAppDeps = {
		appSecret: secret,
		verifyToken: "v",
		phoneKey: `phone-${crypto.randomUUID()}`,
		links: { ...memoryPhoneLinks(), lookup: async () => MEMBER },
		inbox: { claim: async (id) => (seen.has(id) ? false : (seen.add(id), true)), release: async (id) => void seen.delete(id) },
		membership: async () => "shop_owner",
		fetchMedia: async () => (downloads++, { contentType: "image/jpeg", base64: btoa("made-up page") }),
		handoff: async (_member, message) => (handed.push(message), "Page received."),
		send: async (_to, text) => void sent.push(text),
		later: async (job) => void jobs.push(job),
		inviteUrl: "https://ledger.test/sign-up",
		now: () => clock.now,
		...over,
	};
	const photo = async (id = "wamid.1") => {
		const raw = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from: FROM, id, type: "image", image: { id: "media-1" } }] } }] }] });
		return handleWhatsApp(new Request("https://ledger.test/channels/whatsapp", { method: "POST", headers: { "x-hub-signature-256": `sha256=${await hmacHex(secret, raw)}` }, body: raw }), deps);
	};
	return { deps, jobs, sent, handed, clock, photo, downloads: () => downloads };
}

describe("D9: a WhatsApp photo is read after the webhook has answered", () => {
	it("queues the page once, without downloading it, and answers 200", async () => {
		const c = await channel();
		expect((await c.photo()).status).toBe(200);
		await c.photo(); // Meta sends it again
		expect(c.jobs).toHaveLength(1);
		expect([c.downloads(), c.handed.length]).toEqual([0, 0]);
	});

	it("gives the message back when it can't be queued, so Meta's retry is taken", async () => {
		let down = true;
		const jobs: PhotoJob[] = [];
		const c = await channel({ later: async (job) => { if (down) throw new Error("queue down"); jobs.push(job); } });
		await expect(c.photo()).rejects.toThrow(/queue down/);
		down = false;
		await c.photo();
		expect(jobs).toHaveLength(1);
	});

	it("keeps the moment the page arrived, so a retry after midnight stays on its own day", async () => {
		const c = await channel();
		const arrived = c.clock.now;
		await c.photo();
		c.clock.now += 10 * 60_000;
		await handlePhotoJob(c.jobs[0]!, c.deps, false);
		expect(c.handed[0]!.at).toBe(arrived);
		expect(c.sent).toEqual(["Page received."]);
	});

	it("checks the member again when the page is read, not only when it arrived", async () => {
		const c = await channel();
		await c.photo();
		await handlePhotoJob(c.jobs[0]!, { ...c.deps, membership: async () => null }, false);
		expect(c.handed).toHaveLength(0);
	});

	it("throws to be tried again, and on the last try tells the person instead of going quiet", async () => {
		const c = await channel({ fetchMedia: async () => { throw new Error("down"); } });
		await c.photo();
		await expect(handlePhotoJob(c.jobs[0]!, c.deps, false)).rejects.toThrow(/down/);
		expect(c.sent).toHaveLength(0);
		await handlePhotoJob(c.jobs[0]!, c.deps, true);
		expect(c.sent).toHaveLength(1);
		expect(c.sent[0]).toMatch(/send it again/i);
	});
});

describe("D9: a page whose reading was cut off", () => {
	it("is read on the next try, and a page already read is still a duplicate", async () => {
		const t = await twoCompanies();
		const tenant = asAgent({ companyId: t.companyA, userId: t.ownerA.userId, sessionId: "wa", principal: "human" });
		const base64 = btoa("made-up page");
		const photo = { sha256: await photoSha256(base64), contentType: "image/jpeg" as const, base64 };
		// The server stopped after the photo was stored and before it was read.
		await t.door.run(tenant, "store_page_photo", { day: DAY_2, sha256: photo.sha256, contentType: photo.contentType, bytes: base64 }, { idempotencyKey: `photo:${DAY_2}:${photo.sha256}` });
		const submit = async () => {
			const run = await runTool(getTool("submit_page_photo"), { day: DAY_2, photo }, {
				tenant, door: t.door, now: () => t.clock.now, memo: makeMemo(),
				extractor: scriptedExtractor({ lines: [{ line: 1, customer: "Customer 03", amount: "120", direction: "credit", confidence: "sure" }] }),
				approvals: { send: async () => undefined },
			});
			return run.kind === "result" ? run.output.status : run;
		};
		expect(await submit()).toBe("check_ready");
		expect(await submit()).toBe("duplicate_photo");
	});
});

describe("D10: many requests share few database connections", () => {
	it("uses Neon's pooled address once, and leaves any other address and the password alone", () => {
		const secret = crypto.randomUUID();
		const at = (host: string) => `postgresql://app:${secret}@${host}/db?sslmode=require`;
		expect(pooled(at("ep-made-up-123.c-2.eu-west-9.aws.neon.tech"))).toBe(at("ep-made-up-123-pooler.c-2.eu-west-9.aws.neon.tech"));
		expect(pooled(at("ep-made-up-123-pooler.eu-west-9.aws.neon.tech"))).toBe(at("ep-made-up-123-pooler.eu-west-9.aws.neon.tech"));
		expect(pooled(at("localhost:5432"))).toBe(at("localhost:5432"));
	});

	it("never sets a role or a shop for a whole connection, which a pool would hand to the next shop", () => {
		const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));
		const code = files.map((f) => readFileSync(`src/${f}`, "utf8")).join("\n");
		expect(files.length).toBeGreaterThan(50);
		expect(code.match(/set_config\([^)]*,\s*false\)/g)).toBeNull();
		expect(code.match(/["'`;]\s*set\s+(session\s+|role|search_path|app\.)/gi)).toBeNull();
		expect(code.match(/pg_(try_)?advisory_lock|\blisten\s+[a-z_]+;/gi)).toBeNull();
	});
});

describe("D14: the migration is all or nothing", () => {
	it("sends every statement in one transaction", async () => {
		const calls: string[][] = [];
		await migrateAll({ "one": "create table a (x int); create table b (x int);", "two": "create table c (x int);" }, async (all) => void calls.push([...all]));
		expect(calls).toEqual([["create table a (x int)", "create table b (x int)", "create table c (x int)"]]);
	});

	it("leaves nothing behind when a late statement fails, and the real tables can all be made in one transaction", async () => {
		const { PLATFORM_SCHEMAS } = await import("../../src/platform/schema.ts");
		const { vector } = await import("@electric-sql/pglite-pgvector");
		const pg = new PGlite({ extensions: { vector } });
		const atOnce = (all: readonly string[]) => pg.transaction(async (tx) => { for (const s of all) await tx.query(s); });
		const tables = async () => Number((await pg.query<{ n: number }>("select count(*)::int as n from information_schema.tables where table_schema = 'public'")).rows[0]!.n);
		await expect(migrateAll({ ...PLATFORM_SCHEMAS, broken: "create table broken (x no_such_type);" }, atOnce)).rejects.toThrow();
		expect(await tables()).toBe(0);
		await migrateAll(PLATFORM_SCHEMAS, atOnce);
		await migrateAll(PLATFORM_SCHEMAS, atOnce); // twice changes nothing
		expect(await tables()).toBeGreaterThan(20);
		await pg.close();
	}, 180_000); // makes the whole schema three times: 35 s on this laptop with nothing else running
});
