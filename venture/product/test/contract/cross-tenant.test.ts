// The cross-tenant suite, against every adapter (KSoR rule 19, spec F12). Shop B must never read,
// write or approve anything of shop A's, whatever it puts in tool input or a link.
import { describe, expect, it } from "vitest";
import { signApprovalLink } from "../../src/approvals.ts";
import { DAY_1, MONTH, confirmedEntries } from "../support/fixtures.ts";
import { SHOP_A, SHOP_B, makeApp } from "../support/app.ts";

for (const adapterName of ["fake", "native-neon"] as const) {
	describe(`cross-tenant: ${adapterName}`, () => {
		async function shopAWithADay() {
			const app = await makeApp(adapterName);
			const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
			const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
			await app.door.decide(app.ownerA, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
			await app.door.execute(app.agentA, proposalId);
			return { app, proposalId };
		}

		it("shop B reads none of shop A's entries or days", async () => {
			const { app } = await shopAWithADay();
			const month = await app.door.run(app.ownerB, "read_month", { month: MONTH });
			expect(month.status).toBe("COMMITTED");
			expect(month.status === "COMMITTED" && month.result).toMatchObject({ entries: [] });
		});

		it("a company id put in tool input is ignored: the company comes only from the verified session", async () => {
			const { app } = await shopAWithADay();
			const month = await app.door.run(app.ownerB, "read_month", { month: MONTH, companyId: SHOP_A } as never);
			expect(month.status === "COMMITTED" ? month.result : month).not.toMatchObject({ entries: [{ account: "C01" }] });
			expect(JSON.stringify(month)).not.toContain("Customer 01");
		});

		it("shop B cannot execute or approve shop A's proposal", async () => {
			const app = await makeApp(adapterName);
			const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
			const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
			expect((await app.door.decide(app.ownerB, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" })).status).toBe("DENIED");
			expect((await app.door.execute(app.ownerB, proposalId)).status).toBe("DENIED");
			expect(await app.adapter.admin.entryCount(SHOP_A)).toBe(0);
		});

		it("an approval let go is never carried out and can be asked for again; shop B can't let go of shop A's", async () => {
			const app = await makeApp(adapterName);
			const ask = (idempotencyKey: string) => app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() }, { idempotencyKey });
			const proposed = await ask("first");
			const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
			expect(await app.door.withdraw(app.agentA, proposalId, "not approved yet")).toBe(false);
			await app.door.decide(app.ownerA, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
			expect(await app.door.withdraw(app.ownerB, proposalId, "another shop")).toBe(false);
			expect((await ask("second")).status).toBe("DENIED");
			expect(await app.door.withdraw(app.agentA, proposalId, "the pause ended")).toBe(true);
			expect((await app.door.execute(app.agentA, proposalId)).status).not.toBe("COMMITTED");
			expect(await app.adapter.admin.entryCount(SHOP_A)).toBe(0);
			expect((await ask("third")).status).toBe("REQUIRE_APPROVAL");
		});

		it("a link signed for shop A used by shop B's owner changes nothing", async () => {
			const app = await makeApp(adapterName);
			const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
			const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
			const link = await signApprovalLink(app.linkSecret, { companyId: SHOP_A, proposalId, reviewer: "user-owner-a", exp: app.clock.now + 3_600_000 });
			const result = await app.door.decideByLink(link, { decision: "approve" }, app.ownerB);
			expect(result.status).toBe("DENIED");
			expect(await app.adapter.admin.entryCount(SHOP_A)).toBe(0);
		});

		it("a tampered link reveals nothing and changes nothing", async () => {
			const app = await makeApp(adapterName);
			const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
			const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
			const link = await signApprovalLink(app.linkSecret, { companyId: SHOP_A, proposalId, reviewer: "user-owner-a", exp: app.clock.now + 3_600_000 });
			const tampered = link.replace(SHOP_A, SHOP_B);
			const result = await app.door.decideByLink(tampered, { decision: "approve" });
			expect(result).toMatchObject({ status: "DENIED", code: "INVALID_LINK" });
			expect(JSON.stringify(result)).not.toContain(proposalId);
		});

		if (adapterName === "native-neon") {
			it("forced row-level security refuses another company's rows even to a raw query", async () => {
				const { app } = await shopAWithADay();
				expect(await app.adapter.admin.rawCountAs(SHOP_B, "entries")).toBe(0);
				expect(await app.adapter.admin.rawCountAs(SHOP_A, "entries")).toBe(3);
				await expect(app.adapter.admin.rawInsertEntryAs(SHOP_B, SHOP_A)).rejects.toThrow(/row-level security/);
			});
		}

		void SHOP_B;
	});
}
