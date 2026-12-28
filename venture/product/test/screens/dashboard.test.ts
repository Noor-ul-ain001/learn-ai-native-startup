// Step 38: the model chooses parts and nothing else. Values come from the signed-in person's own books.
import { describe, expect, it } from "vitest";
import { asAgent } from "../../src/tenant.ts";
import { DASHBOARD_URI } from "../../src/tools/dashboard.ts";
import { MONTH, twoCompanies, type TwoCompanies } from "../tenant/support.ts";
import { data, openClient, text } from "./support.ts";

type Entry = [account: string, label: string, rupees: string, direction: "credit" | "payment"];
async function post(t: TwoCompanies, who: "A" | "B", day: string, entries: Entry[]) {
	const [companyId, owner] = who === "A" ? [t.companyA, t.ownerA] : [t.companyB, t.ownerB];
	const human = { companyId, userId: owner.userId, sessionId: "s", principal: "human" as const };
	const asked = await t.door.run(asAgent(human), "post_confirmed_day", { day, entries: entries.map(([account, label, amount, direction]) => ({ account, label, amount: { amount, currency: "PKR" }, direction })) });
	if (asked.status !== "REQUIRE_APPROVAL") throw new Error(JSON.stringify(asked));
	await t.door.decide(human, { proposalId: asked.proposalId, payloadHash: asked.payloadHash, decision: "approve" });
	await t.door.execute(asAgent(human), asked.proposalId);
}
const show = (client: Awaited<ReturnType<typeof openClient>>, parts: unknown, extra = {}) => client.callTool({ name: "show_dashboard", arguments: { month: MONTH, parts, ...extra } as never }).catch((e: Error) => ({ isError: true, content: [{ type: "text", text: e.message }], structuredContent: undefined }));
const ALL = [{ part: "figure", data: "outstanding" }, { part: "status_board", data: "days" }, { part: "comparison", data: "largest_balances" }, { part: "action_list", data: "days_to_settle" }];

describe("show_dashboard", () => {
	it("refuses a part, a question, a fifth part or a value that isn't approved", async () => {
		const t = await twoCompanies();
		const client = await openClient(t, t.ownerA);
		for (const parts of [[{ part: "html", data: "<b>" }], [{ part: "figure", data: "profit" }], [{ part: "trend", data: "days" }], [...ALL, ALL[0]], []]) expect((await show(client, parts)).isError, JSON.stringify(parts)).toBe(true);
		const lied = await show(client, [{ part: "figure", data: "credits", value: "Rs 999999", title: "Profit" }]);
		expect(JSON.stringify(lied)).not.toMatch(/999999|Profit/);
	});

	it("fills each part from the person's own books, and the other shop's figures never appear", async () => {
		const t = await twoCompanies();
		await post(t, "A", "2026-12-07", [["C71", "Customer 71", "1500", "credit"], ["C72", "Customer 72", "200", "payment"]]);
		await post(t, "B", "2026-12-07", [["C99", "OTHER-SHOP", "987654", "credit"]]);
		const answer = await show(await openClient(t, t.ownerA), ALL, { companyId: t.companyB });
		const all = JSON.stringify(answer);
		expect(all).toContain("Customer 71");
		expect(all).not.toMatch(/OTHER-SHOP|987,?654/);
		const parts = data(answer).parts as { part: string; days?: { day: string; status: string }[] }[];
		expect(parts.map((p) => p.part)).toEqual(ALL.map((p) => p.part));
		expect(parts[1]!.days!.find((d) => d.day === "2026-12-07")!.status).toBe("confirmed");
		// What the picture says, the words say too.
		for (const said of ["Owed to the shop now", "Who owes most", "Days that need you", "Rs 1500"]) expect(text(answer).replaceAll(",", "")).toContain(said);
	});

	it("stays small with a customer list far longer than a screen", async () => {
		const t = await twoCompanies();
		await post(t, "A", "2026-12-08", Array.from({ length: 150 }, (_, i) => [`C${i + 100}`, `Customer ${i} ${"x".repeat(80)}`, String(1000 + i), "credit"] as Entry));
		const answer = await show(await openClient(t, t.ownerA), [...ALL.slice(0, 3), { part: "trend", data: "credits_by_day" }]);
		expect(JSON.stringify(answer.structuredContent).length).toBeLessThan(16_000);
		expect(data(answer).parts[2]).toMatchObject({ more: expect.any(Number) });
	});

	it("points at one self-contained screen, for a viewer too", async () => {
		const t = await twoCompanies();
		const client = await openClient(t, t.viewerA);
		const tool = (await client.listTools()).tools.find((x) => x.name === "show_dashboard")!;
		expect((tool._meta as { ui: { resourceUri: string } }).ui.resourceUri).toBe(DASHBOARD_URI);
		const screen = (await client.readResource({ uri: DASHBOARD_URI })).contents[0] as { mimeType: string; text: string };
		expect(screen.mimeType).toBe("text/html;profile=mcp-app");
		expect(screen.text).not.toMatch(/<script[^>]+src=|<link[^>]+href=|@import|url\(\s*["']?https?:/i);
		expect((await show(client, [ALL[0]])).isError).toBeFalsy();
	});
});
