// Step 46: two internal workers held to their contracts.
import { expect, it } from "vitest";
import { followUps, INTERNAL_WORKERS, mayDo, triage, type ShopState } from "../../src/company/internal-workers.ts";

const said = (description: string, kind: "bug" | "request" | "praise" | "confusion" = "bug") => triage({ kind, description });

it.each([
	["I can see another shop's customers", 1, "founder"],
	["Doosri dukaan ka hisaab nazar aa raha hai", 1, "founder"],
	["The total for November is wrong", 1, "founder"],
	["Total galat hai", 1, "founder"],
	["Please delete all my data", 2, "data-protection lawyer"],
	["I cannot sign in since morning", 2, "founder"],
	["kuch ajeeb ho raha hai", 2, "founder"],
])("%s: severity %i, to a named role", (text, severity, to) => {
	expect(said(text)).toMatchObject({ severity, to, alone: false });
});
it.each([
	["Aap ne mujh se 1,000 le liye, lekin kaam nahi hua. Paise wapas karein", "request"],
	["Mere paisay wapis chahiye", "request"],
	["I want a refund", "request"],
	["Give me my money back, the total is wrong", "bug"],
	["I was charged twice", "confusion"],
	["Do dafa paise kat gaye", "bug"],
] as const)("%s: money goes to the founder at once", (text, kind) => {
	expect(said(text, kind)).toMatchObject({ why: "money back or a wrong charge", severity: 1, to: "founder", withinHours: 1, alone: false });
});
it("another shop's data still comes before money, and a question about the price isn't a refund", () => {
	expect(said("I saw another shop, give me my money back").why).toBe("another shop's data was seen");
	expect(said("What is the price for two shops?", "confusion").alone).toBe(true);
});
it("the contract names every reason the code escalates for", () => {
	const contract = INTERNAL_WORKERS.find((w) => w.id === "support-triage")!;
	for (const text of ["I saw another shop", "refund", "the total is wrong", "delete my data", "I cannot sign in", "kuch ajeeb"]) {
		expect(contract.mustEscalate).toContain(said(text).why);
	}
});
it("a serious thing said as praise or a request is still serious", () => {
	expect(said("Great app, but I saw a different shop in it", "praise").severity).toBe(1);
	expect(said("Delete my records", "request").severity).toBe(2);
});
it("handles only what can wait on its own", () => {
	expect(said("Add a dark theme", "request")).toMatchObject({ severity: 4, alone: true });
	expect(said("What does no udhaar mean?", "confusion")).toMatchObject({ severity: 3, alone: true });
});
it("no internal worker may send, credit or change anything, or do another's work", () => {
	for (const w of INTERNAL_WORKERS) for (const action of ["send", "credit", "refund", "change_record", "approve"]) expect(mayDo(w.id, action)).toBe(false);
	expect(mayDo("renewal-tracker", "sort")).toBe(false);
	expect(mayDo("nobody", "sort")).toBe(false);
	for (const w of INTERNAL_WORKERS) expect(w.mustEscalate.length).toBeGreaterThan(0);
});
it("a dispute or a long unpaid month goes to a person, never a follow-up", () => {
	const shop = { shop: "Shop 1", lastClosed: "2026-11", openDispute: false, unpaidDays: null, saidNo: false };
	const next = (s: Partial<ShopState>) => followUps([{ ...shop, ...s }], "2026-11", 14)[0]!;
	expect(next({}).next).toBe("thank and ask");
	expect(next({ lastClosed: "2026-10" }).next).toBe("ask what stopped them");
	expect(next({ unpaidDays: 14 }).next).toBe("thank and ask");
	expect(next({ unpaidDays: 15 })).toMatchObject({ next: "a person decides", to: "founder" });
	expect(next({ openDispute: true, unpaidDays: 99 })).toMatchObject({ next: "a person decides", why: "an open dispute" });
});
it("a shop that said not to ask again is left off the list, unless money or a dispute is open", () => {
	const shop: ShopState = { shop: "Shop 2", lastClosed: "2026-10", openDispute: false, unpaidDays: null, saidNo: true };
	expect(followUps([shop, { ...shop, shop: "Shop 3", saidNo: false }], "2026-11", 14).map((f) => f.shop)).toEqual(["Shop 3"]);
	expect(followUps([{ ...shop, lastClosed: "2026-11" }], "2026-11", 14)).toEqual([]);
	expect(followUps([{ ...shop, openDispute: true }], "2026-11", 14)[0]).toMatchObject({ next: "a person decides", to: "founder" });
	expect(followUps([{ ...shop, unpaidDays: 15 }], "2026-11", 14)[0]).toMatchObject({ next: "a person decides", to: "founder" });
});
