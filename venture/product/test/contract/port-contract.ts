// The one contract every adapter behind the UdhaarBookPort must pass (fake, native-neon, and any
// later adapter such as step 45's). Written once; run against each adapter by its own test file.
import { describe, expect, it } from "vitest";
import type { AdapterName, LedgerAdapter } from "../../src/dsor/adapter.ts";
import { DAY_1, DAY_2, MONTH, confirmedEntries } from "../support/fixtures.ts";
import { OWNER_A, SHOP_A, SHOP_B, makeAdapter } from "../support/app.ts";

const A = { companyId: SHOP_A };
const B = { companyId: SHOP_B };

export function portContract(name: AdapterName): void {
	describe(`UdhaarBookPort contract: ${name}`, () => {
		const fresh = async (): Promise<LedgerAdapter> => {
			const adapter = await makeAdapter(name);
			await adapter.admin.addMembership(SHOP_A, OWNER_A, "shop_owner");
			return adapter;
		};

		it("reports its own name", async () => {
			expect((await fresh()).name).toBe(name);
		});

		it("reads a member's role from its own records", async () => {
			const adapter = await fresh();
			expect(await adapter.membership(A, OWNER_A)).toBe("shop_owner");
			expect(await adapter.membership(B, OWNER_A)).toBeNull();
		});

		it("posts a confirmed day once per idempotency key, keeping money exact", async () => {
			const adapter = await fresh();
			const first = await adapter.postConfirmedDay(A, { day: DAY_1, entries: confirmedEntries() }, "key-day-1");
			const again = await adapter.postConfirmedDay(A, { day: DAY_1, entries: confirmedEntries() }, "key-day-1");
			expect(first.posted).toBe(true);
			expect(again.posted).toBe(false);
			expect(again.entryIds).toEqual(first.entryIds);
			const month = await adapter.readMonth(A, MONTH);
			expect(month.entries).toHaveLength(3);
			expect(month.entries.map((e) => e.amount)).toEqual([
				{ amount: "500", currency: "PKR" },
				{ amount: "1250", currency: "PKR" },
				{ amount: "200", currency: "PKR" },
			]);
			expect(month.days[DAY_1]).toBe("confirmed");
		});

		it("refuses a second posting for a day already confirmed under another key", async () => {
			const adapter = await fresh();
			await adapter.postConfirmedDay(A, { day: DAY_1, entries: confirmedEntries() }, "key-a");
			await expect(adapter.postConfirmedDay(A, { day: DAY_1, entries: confirmedEntries() }, "key-b")).rejects.toThrow(/already confirmed/);
		});

		it("records an explicit no-udhaar day with no entries", async () => {
			const adapter = await fresh();
			await adapter.markNoUdhaar(A, { day: DAY_2 }, "key-none");
			const month = await adapter.readMonth(A, MONTH);
			expect(month.days[DAY_2]).toBe("no_udhaar");
			expect(month.entries).toEqual([]);
		});

		it("stores a page photo under the company's key and finds it by hash", async () => {
			const adapter = await fresh();
			const stored = await adapter.storePagePhoto(A, { day: DAY_1, sha256: "a".repeat(64), contentType: "image/jpeg", bytes: "AAAA" }, "photo");
			expect(stored.photoRef.startsWith(`org:${SHOP_A}:`)).toBe(true);
			expect((await adapter.findPhotos(A, DAY_1)).map((p) => p.sha256)).toEqual(["a".repeat(64)]);
		});

		it("keeps every statement version; a status change never edits the totals", async () => {
			const adapter = await fresh();
			const draft = await adapter.saveStatementDraft(A, {
				month: MONTH,
				account: "C01",
				label: "Customer 01",
				opening: "0",
				credits: "500",
				payments: "200",
				closing: "300",
				entryIds: ["e1", "e2"],
			});
			expect(draft.version).toBe(1);
			const second = await adapter.saveStatementDraft(A, { ...draft, closing: "300" });
			expect(second.version).toBe(2);
			await adapter.setStatementStatus(A, { statementId: draft.statementId, version: 1, status: "rejected", reason: "wrong", decisionId: "d1" }, "s1");
			const all = await adapter.listStatements(A, MONTH);
			expect(all.map((s) => [s.version, s.status])).toEqual([
				[1, "rejected"],
				[2, "draft"],
			]);
			expect(all[0]?.closing).toBe("300");
		});

		it("claims an idempotency key atomically and reports a payload conflict", async () => {
			const adapter = await fresh();
			const claim = { principalId: OWNER_A, operation: "store_page_photo", key: "k", payloadHash: "1".repeat(64) };
			const [x, y] = await Promise.all([adapter.claim(A, claim), adapter.claim(A, claim)]);
			expect([x.state, y.state].sort()).toEqual(["claimed", "in_flight"]);
			expect((await adapter.claim(A, { ...claim, payloadHash: "2".repeat(64) })).state).toBe("conflict");
		});

		it("moves a proposal only forward and never out of a terminal state", async () => {
			const adapter = await fresh();
			const proposal = await adapter.createProposal(A, {
				operation: "post_confirmed_day",
				exclusiveOver: `day:${DAY_1}`,
				payload: { day: DAY_1 },
				payloadHash: "3".repeat(64),
				requestedBy: OWNER_A,
				expiresAt: Date.parse("2026-12-03T00:00:00Z"),
			});
			expect(proposal.status).toBe("pending");
			expect(await adapter.transitionProposal(A, proposal.proposalId, "pending", "rejected", { by: OWNER_A, cause: "owner" })).toBe(true);
			expect(await adapter.transitionProposal(A, proposal.proposalId, "pending", "approved", { by: OWNER_A, cause: "owner" })).toBe(false);
			expect((await adapter.getProposal(A, proposal.proposalId))?.status).toBe("rejected");
		});

		it("opening balances: from the owner's list once, then from the last closed month", async () => {
			const adapter = await fresh();
			const list = [{ label: "Customer 08", amount: "3200" }, { label: "Customer 09", amount: "-150" }];
			expect(await adapter.importOpening(A, { month: MONTH, balances: list }, "import")).toEqual({ imported: true, customers: 2 });
			expect(await adapter.importOpening(A, { month: MONTH, balances: list }, "import")).toEqual({ imported: false, customers: 2 });
			await expect(adapter.importOpening(A, { month: MONTH, balances: list }, "other")).rejects.toThrow(/already brought in/);
			expect(await adapter.openingFor(A, MONTH)).toEqual({ state: "known", balances: [{ account: "C01", label: "Customer 08", amount: "3200" }, { account: "C02", label: "Customer 09", amount: "-150" }] });
			expect(await adapter.openingFor(B, MONTH)).toEqual({ state: "known", balances: [] });

			// The next month can't start until this one is closed, and a month is never skipped.
			expect(await adapter.openingFor(A, "2027-01")).toEqual({ state: "earlier_month_open", month: MONTH });
			await adapter.saveStatementDraft(A, { month: MONTH, account: "C01", label: "Customer 08", opening: "3200", credits: "0", payments: "0", closing: "3200", entryIds: [] });
			await adapter.closeMonth(A, { month: MONTH, totals: { C01: "3200" } }, "close");
			expect(await adapter.openingFor(A, "2027-01")).toEqual({ state: "known", balances: [{ account: "C01", label: "Customer 08", amount: "3200" }] });
			expect(await adapter.openingFor(A, "2027-02")).toEqual({ state: "earlier_month_open", month: "2027-01" });
		});

		it("never gives a new customer a code already used for another one", async () => {
			const adapter = await fresh();
			await adapter.postConfirmedDay(A, { day: DAY_1, entries: [
				{ account: "C02", label: "Customer 05", amount: { amount: "10", currency: "PKR" }, direction: "credit" },
				{ account: null, label: "Customer 06", amount: { amount: "20", currency: "PKR" }, direction: "credit" },
			] }, "k");
			const { entries } = await adapter.readMonth(A, MONTH);
			expect(new Set(entries.map((e) => e.account)).size).toBe(2);
		});

		it("closes a month once and keeps the close record", async () => {
			const adapter = await fresh();
			const first = await adapter.closeMonth(A, { month: MONTH, totals: { C01: "300" } }, "close");
			const again = await adapter.closeMonth(A, { month: MONTH, totals: { C01: "300" } }, "close");
			expect(first.closed).toBe(true);
			expect(again.closed).toBe(false);
			expect((await adapter.readPeriod(A, MONTH))?.status).toBe("closed");
		});
	});
}
