// The case file's rules on every store: in memory, on PGlite and (with `npm run test:neon`) on the
// Neon dev branch. Append-only, server-assigned origins, superseding, one transaction for a record
// with its inbox claim and outbox events, and shop B never sees shop A's matter. Synthetic data only.
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import type { SqlClient } from "../../src/dsor/adapters/native-neon.ts";
import { CaseFile, memoryCaseStore, type CaseStore } from "../../src/ssor/case-file.ts";
import { createNeonCaseStore } from "../../src/ssor/neon-case-store.ts";
import { neonDevClient, useNeonDev } from "../support/neon-dev.ts";

const A = "company-shop-a";
const B = "company-shop-b";
const MATTER_A = `company:${A}:close:2026-12`;
const T = Date.parse("2026-12-01T20:00:00Z");

async function postgres(): Promise<SqlClient & { schema?: string }> {
	if (useNeonDev()) {
		const { client, schema } = await neonDevClient();
		return Object.assign(client, { schema });
	}
	const db = new PGlite();
	return {
		async query(text, params = []) {
			const r = await db.query(text, params as unknown[]);
			return { rows: r.rows as Record<string, unknown>[] };
		},
		async exec(text) {
			await db.exec(text);
		},
	};
}

const stores: [string, () => Promise<CaseStore>][] = [
	["memory", async () => memoryCaseStore()],
	[
		useNeonDev() ? "neon dev branch" : "postgres (PGlite)",
		async () => {
			const sql = await postgres();
			const store = await createNeonCaseStore(sql, { schema: sql.schema });
			await store.migrate();
			return store;
		},
	],
];

for (const [name, make] of stores) {
	describe(`case file: ${name}`, () => {
		const fresh = async () => {
			const store = await make();
			const file = new CaseFile(store, () => T);
			await file.open(A, MATTER_A, "monthly_close", "2026-12");
			return { store, file };
		};

		it("assigns the origin and both times on the server, and keeps records in order", async () => {
			const { file } = await fresh();
			const r = await file.append(A, MATTER_A, { kind: "claim", summary: "model reading", validAt: T - 1000, source: { kind: "model", model: "recorded" } });
			expect(r).toMatchObject({ origin: "inferred", validAt: T - 1000, recordedAt: T });
			const all = await file.records(A, MATTER_A);
			expect(all.map((x) => x.recordId)).toEqual([r.recordId]);
		});

		it("refuses to edit a record, and corrects only by superseding once", async () => {
			const { store, file } = await fresh();
			const r = await file.append(A, MATTER_A, { kind: "claim", summary: "first", validAt: T, source: { kind: "system", system: "workflow" } });
			await expect(store.tryRewrite(A, r.recordId)).rejects.toThrow();
			await file.append(A, MATTER_A, { kind: "claim", summary: "fixed", validAt: T, source: { kind: "system", system: "workflow" }, supersedes: r.recordId });
			await expect(file.append(A, MATTER_A, { kind: "claim", summary: "again", validAt: T, source: { kind: "system", system: "workflow" }, supersedes: r.recordId })).rejects.toThrow();
		});

		it("writes a record with its inbox claim and outbox events together, once", async () => {
			const { store, file } = await fresh();
			const input = { kind: "episode" as const, summary: "payment reported", validAt: T, source: { kind: "system" as const, system: "payments-provider" } };
			const first = await file.appendOnce(A, MATTER_A, { eventId: "evt-1", consumer: "webhook" }, input, [{ eventId: "out-1", type: "payment_reported", payload: { x: 1 } }]);
			const again = await file.appendOnce(A, MATTER_A, { eventId: "evt-1", consumer: "webhook" }, input, [{ eventId: "out-1", type: "payment_reported", payload: { x: 1 } }]);
			expect(first.duplicate).toBe(false);
			expect(again).toMatchObject({ record: null, duplicate: true });
			expect(await file.records(A, MATTER_A)).toHaveLength(1);
			const pending = await store.pendingOutbox(Number.MAX_SAFE_INTEGER, 10);
			expect(pending.filter((e) => e.eventId === "out-1")).toHaveLength(1);
		});

		it("a repeated idempotency key is one record", async () => {
			const { file } = await fresh();
			const input = { kind: "episode" as const, summary: "started", validAt: T, source: { kind: "system" as const, system: "cron" }, idempotencyKey: "start" };
			const a = await file.append(A, MATTER_A, input);
			const b = await file.append(A, MATTER_A, input);
			expect(b.recordId).toBe(a.recordId);
			expect(await file.records(A, MATTER_A)).toHaveLength(1);
		});

		it("shop B cannot read, write or supersede shop A's matter", async () => {
			const { store, file } = await fresh();
			const r = await file.append(A, MATTER_A, { kind: "claim", summary: "A's", validAt: T, source: { kind: "system", system: "workflow" } });
			expect(await file.records(B, MATTER_A)).toEqual([]);
			expect(await store.getMatter(B, MATTER_A)).toBeNull();
			await expect(file.append(B, MATTER_A, { kind: "claim", summary: "B's", validAt: T, source: { kind: "system", system: "w" } })).rejects.toThrow();
			await expect(store.append(B, { ...r, companyId: A, recordId: crypto.randomUUID() }, {})).rejects.toThrow();
			expect(await store.acceptOnce(B, "evt-x", "c", T)).toBe(true);
			expect(await store.wasAccepted(A, "evt-x", "c")).toBe(false);
		});
	});
}
