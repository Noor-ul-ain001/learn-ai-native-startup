// Step 26: structured feedback, for the signed-in shop only. Made-up text and a number from the test range.
import { describe, expect, it } from "vitest";
import { handleApiV1 } from "../../src/api/v1.ts";
import { feedbackSql, memoryFeedback, neonFeedback } from "../../src/platform/feedback.ts";
import { tenantDb } from "../../src/platform/tenant-db.ts";
import { correlationId } from "../../src/platform/usage.ts";
import { pgliteClient } from "../support/app.ts";
import { twoCompanies } from "../tenant/support.ts";

describe("feedback", () => {
	it("goes to the signed-in shop, carries the job's ID, and refuses contact details", async () => {
		const t = await twoCompanies();
		const feedback = memoryFeedback();
		const send = async (body: unknown) => (await handleApiV1(t.request("/api/v1/feedback", { method: "POST", as: t.viewerA, body: JSON.stringify(body) }), { auth: t.auth, door: t.door, now: () => 7, feedback })).status;
		expect(await send({ kind: "confusion", description: "Line 4 ka sawal samajh nahi aya", job: "page:2026-12-02", companyId: t.companyB })).toBe(201);
		expect(await send({ kind: "bug", description: "call me on 0300 0000 001" })).toBe(422);
		expect(await send({ kind: "bug", description: "mail someone@example.com" })).toBe(422);
		expect(await send({ kind: "angry", description: "no such kind" })).toBe(400);
		expect(await feedback.list(t.companyA)).toEqual([{ kind: "confusion", description: "Line 4 ka sawal samajh nahi aya", job: "page:2026-12-02", at: 7, correlationId: await correlationId(t.companyA, "page:2026-12-02") }]);
		expect(await feedback.list(t.companyB)).toEqual([]);
	});

	it("Tenant isolation: in Postgres a shop reads only its own items", async () => {
		const sql = await pgliteClient();
		await sql.exec(feedbackSql);
		const store = neonFeedback(tenantDb(sql));
		await store.add("shop-a", { kind: "praise", description: "acha hai" }, 1);
		expect(await store.list("shop-a")).toHaveLength(1);
		expect(await store.list("shop-b")).toEqual([]);
	});
});
