// show_dashboard (step 38): a screen put together from approved parts. Every value comes from the books
// through the door, as the signed-in person.
import { cite } from "../ksor/rules.ts";
import { formatPkr, sumRupees } from "../money.ts";
import { pakistanDay } from "../pakistan-time.ts";
import { DashboardInput, dashboardAsText, type DashboardPayload, type FilledPart, type Point } from "../screens/dashboard.ts";
import { daysOf, readMonth, readOpening, totalsByAccount } from "./months.ts";
import { refusal, result, type LedgerTool } from "./runner.ts";

export const DASHBOARD_URI = "ui://ledger-desk/dashboard.html";
const LARGEST = 8;
const MAX_ACTIONS = 10;

export const showDashboard: LedgerTool<DashboardInput> = {
	name: "show_dashboard",
	title: "Show the month",
	description:
		"Draw a small screen about one month, from one to four approved parts. Use it when the person asks to see, compare or follow several things at once, such as how the month is going. Choose parts that answer the question and no others. For one number use ask_books and answer in words. For a day's page use review_open_questions. You choose the parts only: the values come from the books, and the same answer is in the text.",
	input: DashboardInput,
	annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	action: "read",
	screen: DASHBOARD_URI,
	async execute({ month, parts }, ctx) {
		const books = await readMonth(ctx, month);
		if (!books) return refusal("NOT_AVAILABLE");
		const today = pakistanDay(ctx.now());
		const days = daysOf(month).map((day) => ({ day, status: books.days[day] === "confirmed" ? ("confirmed" as const) : books.days[day] ? ("no_udhaar" as const) : day > today ? ("later" as const) : ("open" as const) }));
		const open = days.filter((d) => d.status === "open").map((d) => d.day);
		const sum = (direction: "credit" | "payment", day?: string) => sumRupees(books.entries.filter((e) => e.direction === direction && (!day || e.day === day)).map((e) => e.amount.amount));
		const needsBalances = parts.some((p) => p.data === "outstanding" || p.data === "largest_balances");
		const before = needsBalances ? await readOpening(ctx, month) : { balances: [] };
		if ("refused" in before) return refusal(before.refused, before.detail);
		const totals = totalsByAccount(books.entries, before.balances);
		const figure = (data: string): FilledPart => {
			const rs = (n: bigint) => `Rs ${formatPkr(n)}`;
			if (data === "outstanding") return { part: "figure", title: "Owed to the shop now", value: rs(totals.reduce((n, t) => n + t.closing, 0n)) };
			if (data === "credits") return { part: "figure", title: "Udhaar given this month", value: rs(sum("credit")) };
			if (data === "payments") return { part: "figure", title: "Received this month", value: rs(sum("payment")) };
			if (data === "entries") return { part: "figure", title: "Entries this month", value: String(books.entries.length) };
			return { part: "figure", title: "Days not settled", value: String(open.length) };
		};
		const filled = parts.map((p): FilledPart => {
			if (p.part === "figure") return figure(p.data);
			if (p.part === "status_board") return { part: "status_board", title: "The month's days", days };
			if (p.part === "action_list") return { part: "action_list", title: "Days that need you", days: open.slice(0, MAX_ACTIONS), ...(open.length > MAX_ACTIONS ? { more: open.length - MAX_ACTIONS } : {}) };
			if (p.part === "trend") {
				const direction = p.data === "credits_by_day" ? ("credit" as const) : ("payment" as const);
				const points: Point[] = days.filter((d) => d.status !== "later").map((d) => ({ label: d.day, rupees: formatPkr(sum(direction, d.day)) }));
				return { part: "trend", title: direction === "credit" ? "Udhaar given each day" : "Received each day", points };
			}
			if (p.data === "udhaar_and_payments") return { part: "comparison", title: "Given and received", points: [{ label: "Udhaar given", rupees: formatPkr(sum("credit")) }, { label: "Received", rupees: formatPkr(sum("payment")) }] };
			const owing = totals.filter((t) => t.closing > 0n).sort((a, b) => (a.closing < b.closing ? 1 : a.closing > b.closing ? -1 : a.account.localeCompare(b.account)));
			return { part: "comparison", title: "Who owes most", points: owing.slice(0, LARGEST).map((t) => ({ label: t.label, rupees: formatPkr(t.closing) })), ...(owing.length > LARGEST ? { more: owing.length - LARGEST } : {}) };
		});
		const payload: DashboardPayload = { month, asOf: new Date(ctx.now()).toISOString(), complete: !days.some((d) => d.status === "open" || d.status === "later"), parts: filled };
		return result({ ...payload, inWords: dashboardAsText(payload), rules: [cite(11), cite(12)] });
	},
};
