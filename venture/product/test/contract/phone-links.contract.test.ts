// Phone links on every store: in memory and on PGlite (or the Neon dev branch with `npm run test:neon`).
// One number per member, one member per number, codes used once inside 10 minutes. Made-up IDs and
// number hashes only.
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { createNeonPhoneLinks } from "../../src/channels/phone-links-neon.ts";
import { CODE_TTL_MS, memoryPhoneLinks, type PhoneLinkStore } from "../../src/channels/whatsapp.ts";
import type { SqlClient } from "../../src/dsor/adapters/native-neon.ts";
import { neonDevClient, useNeonDev } from "../support/neon-dev.ts";

const T = Date.parse("2026-12-20T10:00:00Z");

async function postgres(): Promise<SqlClient> {
	if (useNeonDev()) {
		const { client, schema } = await neonDevClient();
		await client.exec(`set search_path to ${schema}`);
		return client;
	}
	const db = new PGlite();
	return {
		async query(text, params = []) {
			return { rows: (await db.query(text, params as unknown[])).rows as Record<string, unknown>[] };
		},
		async exec(text) {
			await db.exec(text);
		},
	};
}

const stores: [string, () => Promise<PhoneLinkStore>][] = [
	["memory", async () => memoryPhoneLinks()],
	[
		useNeonDev() ? "neon dev branch" : "postgres (PGlite)",
		async () => {
			const store = createNeonPhoneLinks(await postgres());
			await store.migrate();
			return store;
		},
	],
];

describe.each(stores)("phone links (%s)", (_name, make) => {
	it("links a number to the member a code was issued to, once", async () => {
		const links = await make();
		const code = await links.issueCode("company-a", "user-a1", T);
		expect(await links.consume(code, "hash-1", T)).toEqual({ companyId: "company-a", userId: "user-a1" });
		expect(await links.consume(code, "hash-2", T)).toBeNull();
		expect(await links.lookup("hash-1")).toEqual({ companyId: "company-a", userId: "user-a1" });
		expect(await links.lookup("hash-2")).toBeNull();
	});

	it("refuses an expired code", async () => {
		const links = await make();
		const code = await links.issueCode("company-a", "user-a1", T);
		expect(await links.consume(code, "hash-1", T + CODE_TTL_MS + 1)).toBeNull();
	});

	it("keeps one number per member and one member per number", async () => {
		const links = await make();
		await links.consume(await links.issueCode("company-a", "user-a1", T), "hash-1", T);
		await links.consume(await links.issueCode("company-a", "user-a1", T), "hash-2", T);
		expect(await links.lookup("hash-1")).toBeNull();
		await links.consume(await links.issueCode("company-b", "user-b1", T), "hash-2", T);
		expect(await links.lookup("hash-2")).toEqual({ companyId: "company-b", userId: "user-b1" });
		await links.unlink("hash-2");
		expect(await links.lookup("hash-2")).toBeNull();
	});
});
