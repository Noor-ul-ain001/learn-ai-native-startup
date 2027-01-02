// The demo shop (step 47): made-up books that start the same every morning. Emptying a shop is
// dangerous, so it is refused unless the shop was made as a demo and every person in it has a made-up
// address. Its people and their sign-in stay, so the connector still works the next day.
import type { AdapterAdmin } from "../dsor/adapter.ts";
import type { Door } from "../dsor/door.ts";
import { pakistanMonth } from "../pakistan-time.ts";
import { asAgent, type TenantContext } from "../tenant.ts";
import { type Atomically, type Erasure, emptyShop } from "./deletion.ts";

export const DEMO_SLUG = "demo-shop-";

const CUSTOMERS = ["Customer 01", "Customer 02", "Customer 03", "Customer 04"] as const;
const OPENING = [900, 150, 2400, 350];
/** Day, customer, rupees. A minus is a payment. */
const LINES: readonly (readonly [number, number, number])[] = [
	[2, 0, 450], [2, 1, 1250], [5, 2, 800], [5, 0, -500], [9, 3, 275], [9, 1, 640], [14, 2, 1500], [14, 3, -350], [20, 0, 320], [20, 1, -1000], [20, 2, 95],
];
/** What each customer owes at the start of a demo. */
export const DEMO_TOTALS: Record<string, string> = Object.fromEntries(CUSTOMERS.map((label, i) => [label, String(OPENING[i]! + LINES.filter((l) => l[1] === i).reduce((sum, l) => sum + l[2], 0))]));

/** The month before this one: all its days have passed, and it isn't closed. */
export function demoMonth(now: number): string {
	const [y, m] = pakistanMonth(now).split("-").map(Number) as [number, number];
	return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
}

/** Empties the demo shop and fills it again. The month's last day stays open, for the page shown in the demo. */
export async function resetDemoShop(use: { run: Atomically; door: Door; admin: AdapterAdmin }, companyId: string, now: number): Promise<Erasure> {
	const [shop, people] = await use.run([
		{ sql: `select slug from "organization" where id = $1`, params: [companyId] },
		{ sql: `select m."userId" as id, m.role, u.email from "member" m join "user" u on u.id = m."userId" where m."organizationId" = $1`, params: [companyId] },
	]);
	const members = people!.rows;
	const owner = members.find((p) => p.role === "owner");
	if (!String(shop!.rows[0]?.slug ?? "").startsWith(DEMO_SLUG) || !owner || !members.every((p) => /^[^@\s]+@example\.com$/.test(String(p.email)))) throw new Error("not a demo shop: nothing was deleted");

	const erased = await emptyShop(use.run, companyId, now);
	if (erased.left.length) throw new Error(`the demo shop isn't empty: ${erased.left.join(", ")}`);

	const person: TenantContext = { companyId, userId: String(owner.id), sessionId: "demo-reset", principal: "human" };
	const agent = asAgent(person);
	// Through the door, like any shop's records: proposed, approved, then posted.
	const post = async (operation: "import_opening_balances" | "post_confirmed_day", input: unknown) => {
		const asked = await use.door.run(agent, operation, input as never);
		if (asked.status !== "REQUIRE_APPROVAL") throw new Error(`${operation}: ${asked.status}`);
		await use.door.decide(person, { proposalId: asked.proposalId, payloadHash: asked.payloadHash, decision: "approve" });
		const done = await use.door.execute(agent, asked.proposalId);
		if (done.status !== "COMMITTED") throw new Error(`${operation}: ${done.status}`);
	};
	const month = demoMonth(now);
	const dayOf = (d: number) => `${month}-${String(d).padStart(2, "0")}`;
	const account = (i: number) => `C${String(i + 1).padStart(2, "0")}`;
	await post("import_opening_balances", { month, balances: CUSTOMERS.map((label, i) => ({ label, amount: String(OPENING[i]) })), sourceSha256: "0".repeat(64) });
	const days = [...new Set(LINES.map((l) => l[0]))];
	for (const d of days) {
		const entries = LINES.filter((l) => l[0] === d).map(([, i, rupees], n) => ({ account: account(i), label: CUSTOMERS[i]!, amount: { amount: String(Math.abs(rupees)), currency: "PKR" }, direction: rupees < 0 ? "payment" : "credit", sourceLine: n + 1 }));
		await post("post_confirmed_day", { day: dayOf(d), entries });
	}
	const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
	await use.admin.resolveRestOfMonth(companyId, month, [...days, last].map(dayOf));
	return erased;
}
